#!/usr/bin/env python3
"""Gera agenda.json (lida pelo Apps Script) a partir dos roteiros e dos vídeos em videos/.

Uso: python3 ferramentas/gerar_agenda.py [--inicio 2026-11-30] [--hora 12:00] [--passo-dias 1]
Só entram na agenda os roteiros que já têm videos/<slug>.mp4. A data/hora é em Brasília (-03:00).
"""
import argparse, datetime as dt, glob, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

RESPOSTAS_PUBLICAS = [
    "Te enviei no direct! 📩",
    "Mandei o passo a passo no seu direct 🚀",
    "Já está no seu direct, confere lá 💬",
    "Enviei no direct! Qualquer dúvida é só responder 🙌",
]

# Passo a passo enviado no direct (até ~900 caracteres: o Instagram limita a mensagem a 1000).
PASSOS = {
    "01-brigadeiro-gourmet": ("brigadeiro gourmet", [
        "Teste a receita com 20 doces e calcule o custo real de cada um.",
        "Defina o preço olhando 3 concorrentes do seu bairro.",
        "Tire fotos boas e monte um cardápio simples no WhatsApp.",
        "Divulgue em grupos do bairro e do condomínio, com encomenda mínima.",
        "Peça indicação e foto do cliente a cada entrega."]),
    "02-lava-jato-domicilio": ("lava-jato na casa do cliente", [
        "Compre o básico: balde, panos de microfibra, shampoo automotivo e mangueira.",
        "Ofereça a primeira lavagem com desconto em condomínios e prédios comerciais.",
        "Agrupe os clientes por região e horário para não perder tempo no deslocamento.",
        "Tire foto de antes e depois e peça indicação.",
        "Venda extras (cera, bancos) e crie clientes fixos semanais."]),
    "03-caneca-personalizada": ("caneca personalizada", [
        "Escolha 5 temas (profissões, datas comemorativas, times).",
        "Compre canecas próprias para sublimação em atacado e teste a arte.",
        "Venda sob encomenda para não ficar com estoque parado.",
        "Poste fotos reais no WhatsApp e no Instagram.",
        "Foque nas datas: Dia das Mães, Natal, formaturas."]),
    "04-reforco-escolar": ("reforço escolar", [
        "Escolha as matérias e séries que você domina de verdade.",
        "Defina a mensalidade e quantas aulas por semana.",
        "Divulgue em grupos de pais e escolas do bairro.",
        "Ofereça uma aula experimental.",
        "Combine pagamento mensal antecipado."]),
    "05-passeador-de-caes": ("passeador de cães", [
        "Cadastre cada cão com contato de emergência e do veterinário.",
        "Combine rotas e horários fixos.",
        "Leve guia reserva e sacolinhas.",
        "Mande foto ou vídeo ao tutor a cada passeio.",
        "Peça indicação nos grupos do prédio e do bairro."]),
    "06-passar-roupa": ("passar roupa", [
        "Tenha um bom ferro e uma tábua firme.",
        "Defina o preço por peça e um valor mínimo por pedido.",
        "Combine retirada e entrega com horário.",
        "Divulgue em condomínios e grupos do bairro.",
        "Cumpra o prazo: é o que gera cliente fixo."]),
    "07-instagram-para-comercio": ("Instagram para comércio local", [
        "Escolha 3 comércios do seu bairro que postam pouco.",
        "Mostre um exemplo de antes e depois de um perfil.",
        "Monte um pacote fixo: número de posts por mês.",
        "Faça um contrato simples e combine pagamento mensal.",
        "Envie um relatório de resultados todo mês."]),
    "08-pao-de-queijo-congelado": ("pão de queijo congelado", [
        "Teste a receita e porcione em pacotes padronizados.",
        "Calcule o custo: ingredientes, embalagem e gás.",
        "Veja as regras de venda de alimentos na sua cidade (vigilância sanitária).",
        "Venda no grupo de WhatsApp com pedidos até um horário fixo.",
        "Entregue congelado, com instruções de preparo."]),
    "09-conserto-de-celular": ("conserto de celular", [
        "Faça um curso de reparo de celulares.",
        "Compre ferramentas e peças de fornecedores confiáveis.",
        "Dê garantia por escrito em cada serviço.",
        "Divulgue em grupos do bairro e lojas parceiras.",
        "Registre cada conserto para controlar custo e lucro."]),
    "10-kit-festa": ("kit de festa infantil", [
        "Monte um kit básico: mesa, painel e decoração.",
        "Calcule o custo de transporte e reposição de itens.",
        "Faça um contrato simples de aluguel, com caução.",
        "Tire fotos do kit montado.",
        "Faça parcerias com buffets e salões de festa."]),
}
NUM = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"]


def dm(titulo, passos):
    t = f"Oi! Aqui vai o passo a passo de {titulo} 👇\n\n" + "\n".join(f"{NUM[i]} {p}" for i, p in enumerate(passos))
    t += "\n\n💡 Os valores do vídeo são ilustrativos e dependem da sua região e do seu esforço."
    assert len(t) <= 950, f"DM longa demais ({len(t)})"
    return t


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--inicio", default="2026-11-30")
    ap.add_argument("--hora", default="12:00")
    ap.add_argument("--passo-dias", type=int, default=1)
    a = ap.parse_args()
    dia = dt.date.fromisoformat(a.inicio)
    h, m = map(int, a.hora.split(":"))
    itens = []
    for f in sorted(glob.glob(os.path.join(ROOT, "roteiros", "[0-9]*.json"))):
        if f.endswith(".render.json"):
            continue
        rot = json.load(open(f))
        slug = rot["slug"]
        if not os.path.exists(os.path.join(ROOT, "videos", f"{slug}.mp4")) or slug not in PASSOS:
            continue
        titulo, passos = PASSOS[slug]
        quando = dt.datetime(dia.year, dia.month, dia.day, h, m)
        itens.append({
            "id": slug,
            "video": f"videos/{slug}.mp4",
            "publicar_em": quando.strftime("%Y-%m-%dT%H:%M:00-03:00"),
            "legenda": rot["legenda_post"],
            "palavra_chave": "renda",
            "resposta_comentario": RESPOSTAS_PUBLICAS,
            "dm_passos": dm(titulo, passos),
        })
        dia += dt.timedelta(days=a.passo_dias)
    json.dump(itens, open(os.path.join(ROOT, "agenda.json"), "w"), ensure_ascii=False, indent=1)
    for i in itens:
        print(i["publicar_em"], i["id"])
    print(f"{len(itens)} vídeo(s) na agenda -> agenda.json")


if __name__ == "__main__":
    main()
