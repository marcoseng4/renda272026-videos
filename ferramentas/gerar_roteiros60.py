#!/usr/bin/env python3
"""Gera os 10 roteiros de ~1 minuto (roteiros/NN-*.json) com gancho em 2 partes.

Estrutura (15 cenas):
 1 GANCHO A  resultado em reais + barreira removida      2 GANCHO B  lacuna de curiosidade ("fica até o fim")
 3 ideia   4 onde achar cliente   5 o que precisa + investimento
 6-8 faz a conta (quantidade, preço, faturamento)   9 re-gancho: desconta o custo   10 lucro   11 "e se for só metade?"
 12 extras   13 primeiro cliente (passos)   14 O ERRO (cumpre a promessa do gancho B)   15 CTA

Uso: python3 ferramentas/gerar_roteiros60.py     (sobrescreve roteiros/01..10)
Os números são ilustrativos; ajuste nos dados abaixo.
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
U = ["zero","um","dois","três","quatro","cinco","seis","sete","oito","nove","dez","onze","doze","treze","quatorze","quinze","dezesseis","dezessete","dezoito","dezenove"]
T = ["","","vinte","trinta","quarenta","cinquenta","sessenta","setenta","oitenta","noventa"]
H = ["","cem","duzentos","trezentos","quatrocentos","quinhentos","seiscentos","setecentos","oitocentos","novecentos"]


def ext(n):
    if n < 20: return U[n]
    if n < 100: return T[n // 10] + (" e " + U[n % 10] if n % 10 else "")
    if n < 1000:
        if n == 100: return "cem"
        return ("cento" if n < 200 else H[n // 100]) + (" e " + ext(n % 100) if n % 100 else "")
    m, r = divmod(n, 1000)
    s = "mil" if m == 1 else ext(m) + " mil"
    if r: s += (" e " if (r < 100 or r % 100 == 0) else " ") + ext(r)
    return s


def brl(n): return "R$ " + f"{n:,}".replace(",", ".")
def cap(s): return s[0].upper() + s[1:]


IDEIAS = [
 dict(slug="01-brigadeiro-gourmet", titulo="BRIGADEIRO", tsize=140, icon="doce", tipo="dia", un="doce", pl="doces", q=50, p=5, c=2, d=20, inv=200,
      hookA="{L} reais de lucro por mês vendendo brigadeiro, sem loja e sem sócio.", h2="ERRO NO PREÇO",
      hookB="Mas existe um erro no preço do doce que transforma esse lucro em prejuízo. Fica até o fim.",
      ctx="A ideia é simples: você produz em casa e vende por encomenda para quem mora perto.", ctx_chip="produz em casa",
      onde=["grupos do bairro", "condomínios", "festas e aniversários"], onde_f="Grupos do bairro, condomínios e quem está organizando aniversário.",
      precisa=["chocolate", "embalagens", "forminhas"], precisa_f="chocolate, embalagens bonitas e forminhas",
      extras=["caixa de presente", "kit para festa", "datas especiais"], extras_f="Vende caixa de presente, kit para festa e aposta em datas especiais.",
      passos=["1 · teste com 20 doces", "2 · poste as fotos", "3 · peça indicação"], passos_f="Faz vinte doces de teste, posta as fotos nos grupos e pede indicação a cada entrega.",
      erro=["embalagem", "gás", "o seu tempo"], erro_f="O erro é esquecer a embalagem, o gás e o seu tempo na hora de fixar o preço.",
      rec_f="Entrega no prazo, capricha na embalagem, e o cliente volta pra encomendar de novo."),
 dict(slug="02-lava-jato-domicilio", titulo="LAVA-JATO", tsize=150, icon="carro", tipo="dia", un="lavagem", pl="carros", q=4, p=50, c=15, d=20, inv=300,
      hookA="{L} reais de lucro por mês lavando carro, e você não precisa de ponto.", h2="ERRO DE PREÇO",
      hookB="Mas tem um erro de preço que derruba o seu lucro logo no primeiro mês. Fica até o fim.",
      ctx="Em vez de esperar o cliente chegar, você vai até o carro dele, com balde e pano.", ctx_chip="você vai até o cliente",
      onde=["condomínios", "prédios comerciais", "vizinhos sem tempo"], onde_f="Condomínios, prédios comerciais e vizinhos que não têm tempo.",
      precisa=["balde", "panos de microfibra", "shampoo automotivo", "mangueira"], precisa_f="balde, panos de microfibra, shampoo automotivo e mangueira",
      extras=["cera", "limpeza de bancos", "higienização"], extras_f="Oferece cera, limpeza de bancos e higienização interna.",
      passos=["1 · lavagem com desconto", "2 · foto de antes e depois", "3 · peça indicação"], passos_f="Oferece a primeira lavagem com desconto, tira foto de antes e depois e pede indicação.",
      erro=["R$ 20 por lavagem", "mal paga o custo"], erro_f="O erro é cobrar vinte reais só pra ganhar cliente. Esse valor mal paga o custo e não sobra nada pra você.",
      rec_f="Cobra o preço justo e entrega bem feito, que o cliente volta toda semana."),
 dict(slug="03-caneca-personalizada", titulo="CANECA", tsize=150, icon="caneca", tipo="dia", un="caneca", pl="canecas", q=3, p=35, c=15, d=20, inv=150,
      hookA="{L} reais de lucro por mês com caneca personalizada, sem montar fábrica.", h2="ESTOQUE PARADO",
      hookB="Só que existe um jeito de errar que enche a sua casa de caneca parada. Fica até o fim.",
      ctx="Você cria a arte no celular, uma gráfica parceira imprime, e o cliente recebe a caneca pronta.", ctx_chip="arte + gráfica parceira",
      onde=["família e amigos", "datas comemorativas", "pequenas empresas"], onde_f="Família e amigos, datas comemorativas e pequenas empresas que querem brinde.",
      precisa=["app de arte", "gráfica parceira", "3 canecas de teste"], precisa_f="um aplicativo de arte, uma gráfica parceira e três canecas de teste",
      extras=["kit com 2 canecas", "brinde para empresas", "caixa de presente"], extras_f="Vende kit com duas canecas, brinde pra empresas e caixa de presente.",
      passos=["1 · faça 3 modelos", "2 · poste e receba pedidos", "3 · só então encomende"], passos_f="Cria três modelos, posta, e só encomenda a impressão depois do pedido.",
      erro=["imprimir antes de vender", "dinheiro parado"], erro_f="O erro é mandar imprimir um monte antes de vender. Sem encomenda, o dinheiro fica parado em caneca.",
      rec_f="Capricha na arte, entrega no prazo, e o cliente indica pra outras pessoas."),
 dict(slug="04-reforco-escolar", titulo="REFORÇO", tsize=150, icon="livro", icon_n="pessoa", tipo="mes", un="aluno", pl="alunos", verbo="paga", q=8, p=180, c=20, d=1, inv=100,
      hookA="{L} reais de lucro por mês dando reforço escolar na sua própria casa.", h2="O PASSO QUE PULAM",
      hookB="Mas tem um passo antes da primeira aula que muita gente pula. Fica até o fim.",
      ctx="Você ensina a matéria que domina, em pequenos grupos, em horários que cabem na sua rotina.", ctx_chip="matéria que você domina",
      onde=["grupos de pais", "escolas do bairro", "vizinhos"], onde_f="Grupos de pais do bairro, escolas por perto e vizinhos com filhos.",
      precisa=["mesa e cadeiras", "quadro", "material impresso"], precisa_f="mesa, cadeiras, um quadro e material impresso",
      extras=["aula antes da prova", "grupo nas férias", "plano de estudo"], extras_f="Oferece aula extra antes das provas, grupo nas férias e plano de estudo.",
      passos=["1 · aula experimental", "2 · combine dias e valor", "3 · cobre antes"], passos_f="Faz uma aula experimental, combina dias e valor, e cobra o mês antes.",
      erro=["valor", "dias", "o que acontece se faltar"], erro_f="O passo que muita gente pula é combinar tudo por escrito: valor, dias e o que acontece se faltar.",
      rec_f="Mostra a evolução do aluno todo mês, e os pais indicam você."),
 dict(slug="05-passeador-de-caes", titulo="PASSEADOR", tsize=140, icon="pata", tipo="dia", un="passeio", pl="cães", q=6, p=25, c=5, d=22, inv=100,
      hookA="{L} reais de lucro por mês passeando com o cachorro dos vizinhos.", h2="REGRA DE SEGURANÇA",
      hookB="Mas existe uma regra de segurança que você precisa combinar antes do primeiro passeio. Fica até o fim.",
      ctx="Muita gente trabalha o dia todo e não tem tempo de passear com o cachorro. Você resolve isso.", ctx_chip="você resolve o passeio",
      onde=["prédios e condomínios", "grupos do bairro", "clínicas veterinárias"], onde_f="Prédios, condomínios, grupos do bairro e clínicas veterinárias.",
      precisa=["guia reserva", "sacolinhas", "bolsa de apoio"], precisa_f="guia reserva, sacolinhas e uma bolsa de apoio",
      extras=["passeio mais longo", "visita ao pet", "banho rápido"], extras_f="Oferece passeio mais longo, visita ao pet quando o dono viaja e banho rápido.",
      passos=["1 · cadastre o cão", "2 · combine horário e rota", "3 · mande foto"], passos_f="Cadastra cada cão, combina horário e rota, e manda uma foto no fim de cada passeio.",
      erro=["coleira firme", "vacinas em dia", "contato do veterinário"], erro_f="A regra é combinar por escrito: coleira firme, vacinas em dia e o contato do veterinário.",
      rec_f="Manda foto de cada passeio, e o dono vira cliente fixo e ainda indica os amigos."),
 dict(slug="06-passar-roupa", titulo="PASSAR ROUPA", tsize=120, icon="camisa", tipo="dia", un="peça", pl="peças", q=25, p=4, c=1, d=22, inv=150,
      hookA="{L} reais de lucro por mês passando roupa pros vizinhos.", h2="A CONTA DE TEMPO",
      hookB="Só que tem uma conta de tempo que decide se vale a pena ou não. Fica até o fim.",
      ctx="Quase ninguém gosta de passar roupa, e muita gente paga pra não ter esse trabalho.", ctx_chip="ninguém gosta de passar",
      onde=["condomínios", "famílias ocupadas", "grupos do bairro"], onde_f="Condomínios, famílias ocupadas e grupos do bairro.",
      precisa=["ferro bom", "tábua firme", "cabides"], precisa_f="um ferro bom, uma tábua firme e cabides",
      extras=["entrega em casa", "pacote semanal", "lavar e passar"], extras_f="Oferece entrega em casa, pacote semanal e o serviço de lavar e passar.",
      passos=["1 · preço por peça", "2 · mínimo por pedido", "3 · combine a retirada"], passos_f="Define o preço por peça, um valor mínimo por pedido e combina o horário de retirada.",
      erro=["25 peças ≈ 2 horas", "cobre um mínimo"], erro_f="A conta é o tempo: vinte e cinco peças levam umas duas horas. Por isso cobra um valor mínimo por pedido.",
      rec_f="Cumpre o prazo, e o cliente passa a mandar roupa toda semana."),
 dict(slug="07-instagram-para-comercio", titulo="INSTAGRAM", tsize=130, icon="celular", icon_n="casa", tipo="mes", un="cliente", pl="clientes", verbo="paga", q=3, p=400, c=50, d=1, inv=100,
      hookA="{L} reais de lucro por mês cuidando do Instagram de três lojinhas do seu bairro.", h2="A PROVA ANTES",
      hookB="Mas você precisa mostrar uma coisa antes de cobrar o primeiro cliente. Fica até o fim.",
      ctx="Muito comércio de bairro posta pouco ou nada. Você cuida do perfil por eles, por mensalidade.", ctx_chip="você cuida do perfil",
      onde=["padarias", "salões", "lojas de bairro"], onde_f="Padarias, salões, lojinhas e restaurantes do seu bairro.",
      precisa=["celular", "app de edição", "agenda de posts"], precisa_f="celular, um aplicativo de edição e uma agenda de posts",
      extras=["stories", "vídeos curtos", "relatório mensal"], extras_f="Oferece stories, vídeos curtos e um relatório mensal com os resultados.",
      passos=["1 · escolha 3 lojas", "2 · mostre um exemplo", "3 · feche o pacote"], passos_f="Escolhe três lojas, mostra um exemplo de antes e depois, e fecha um pacote mensal.",
      erro=["perfil de amostra", "antes e depois"], erro_f="É o exemplo: faça um perfil de amostra com antes e depois, antes de pedir o primeiro pagamento.",
      rec_f="Manda um relatório todo mês, e o cliente renova sem pensar duas vezes."),
 dict(slug="08-pao-de-queijo-congelado", titulo="PÃO DE QUEIJO", tsize=110, icon="pacote", tipo="dia", un="pacote", pl="pacotes", q=15, p=20, c=9, d=20, inv=200,
      hookA="{L} reais de lucro por mês vendendo pão de queijo congelado.", h2="REGRA DA CIDADE",
      hookB="Mas antes de vender o primeiro pacote, tem uma regra da sua cidade que você precisa conferir. Fica até o fim.",
      ctx="Você faz em casa, congela em porções, e o cliente só leva pro forno quando quiser.", ctx_chip="congelado em porções",
      onde=["grupos do bairro", "condomínios", "escritórios por perto"], onde_f="Grupos do bairro, condomínios e escritórios por perto.",
      precisa=["embalagens", "balança", "etiquetas"], precisa_f="embalagens, uma balança e etiquetas",
      extras=["kit café da manhã", "pacote família", "encomenda de festa"], extras_f="Vende kit de café da manhã, pacote família e encomenda pra festa.",
      passos=["1 · teste a receita", "2 · venda por encomenda", "3 · entregue congelado"], passos_f="Testa a receita, vende por encomenda no grupo, e entrega congelado com instrução de preparo.",
      erro=["vigilância sanitária", "regras da cidade"], erro_f="A regra é a vigilância sanitária: procura a prefeitura pra saber o que a venda de alimentos exige.",
      rec_f="Mantém o padrão do sabor e da embalagem, e o cliente pede toda semana."),
 dict(slug="09-conserto-de-celular", titulo="CONSERTO", tsize=150, icon="celular", tipo="dia", un="reparo", pl="reparos", q=2, p=150, c=60, d=22, inv=800,
      hookA="{L} reais de lucro por mês consertando celular.", h2="O QUE MAIS PESA",
      hookB="E a parte que mais pesa não é a peça nem a ferramenta. Fica até o fim.",
      ctx="Tela quebrada e bateria fraca acontecem todo dia, e quem resolve rápido tem fila de clientes.", ctx_chip="tela e bateria",
      onde=["grupos do bairro", "lojas de acessórios", "indicação de clientes"], onde_f="Grupos do bairro, lojas de acessórios e indicação de clientes.",
      precisa=["curso de reparo", "ferramentas", "peças confiáveis"], precisa_f="um curso de reparo, ferramentas e peças de fornecedor confiável",
      extras=["película", "capinha", "limpeza interna"], extras_f="Vende película, capinha e faz limpeza interna.",
      passos=["1 · faça o curso", "2 · compre peças boas", "3 · registre cada serviço"], passos_f="Faz o curso, compra peças boas e registra cada serviço pra controlar custo e lucro.",
      erro=["garantia", "preço certo"], erro_f="O que mais pesa é a garantia: se o aparelho voltar com defeito, você conserta de graça. Coloca isso no preço.",
      rec_f="Dá garantia por escrito, e o cliente confia e volta."),
 dict(slug="10-kit-festa", titulo="KIT FESTA", tsize=150, icon="balao", icon_n="balao", tipo="mes", un="festa", pl="festas", verbo="rende", q=4, p=350, c=80, d=1, inv=600,
      hookA="{L} reais de lucro por mês alugando kit de festa infantil.", h2="O CONTRATO",
      hookB="Mas um detalhe do contrato decide se você lucra ou perde o kit. Fica até o fim.",
      ctx="Você monta um kit com mesa, painel e decoração, e aluga pra quem não quer comprar tudo.", ctx_chip="mesa, painel e decoração",
      onde=["mães e pais do bairro", "buffets", "salões de festa"], onde_f="Mães e pais do bairro, buffets e salões de festa.",
      precisa=["mesa", "painel", "decoração básica"], precisa_f="mesa, painel e decoração básica",
      extras=["balões", "lembrancinhas", "montagem completa"], extras_f="Oferece balões, lembrancinhas e montagem completa.",
      passos=["1 · monte um kit", "2 · tire fotos", "3 · faça parcerias"], passos_f="Monta um kit bonito, tira fotos e faz parceria com buffets e salões.",
      erro=["contrato", "caução"], erro_f="O detalhe é o contrato com caução: se o kit voltar estragado, o valor paga o conserto.",
      rec_f="Entrega montado no horário, e o cliente indica pra outras festas."),
]


def sc(fala, blocks): return {"fala": fala, "falar": fala, "blocks": blocks}
def chip(t, v=None): return {"t": "chip", "text": t, **({"v": v} if v else {})}
def big(t, color=None, size=150): return {"t": "big", "text": t, **({"color": color} if color else {}), "size": size}


def montar(i):
    q, p, c, d = i["q"], i["p"], i["c"], i["d"]
    mes = i["tipo"] == "mes"
    dia = q * p
    fat = dia * d if not mes else q * p
    lucro = (p - c) * q * d
    meio = lucro // 2
    icn = i.get("icon_n", i["icon"])
    hookA = cap(i["hookA"].format(L=ext(lucro)))
    S = []
    S.append(sc(hookA, [big(i["titulo"], size=i["tsize"]), {"t": "icon", "name": i["icon"], "size": 240},
                        big("+ " + brl(lucro), "mint", 190), chip("de lucro por mês", "mint")]))
    S.append(sc(i["hookB"], [chip("fica até o fim", "orange"), big(i["h2"], "orange", 120 if len(i["h2"]) < 15 else 100), chip("e eu mostro como evitar")]))
    S.append(sc(i["ctx"], [chip("a ideia", "mint"), {"t": "icon", "name": i["icon"], "size": 240}, chip(i["ctx_chip"])]))
    S.append(sc("Onde achar cliente? " + i["onde_f"], [chip("onde achar cliente", "mint")] + [big(x.upper(), size=84) for x in i["onde"]]))
    S.append(sc(f"Pra começar, você precisa de {i['precisa_f']}. Dá uns {ext(i['inv'])} reais.",
                [chip("pra começar", "mint")] + [chip(x) for x in i["precisa"]] + [big(brl(i["inv"]), "orange", 140), chip("investimento inicial")]))
    if not mes:
        S.append(sc(f"Faz a conta. {cap(ext(q))} {i['pl']} por dia.", [chip("faz a conta", "mint"), {"t": "stat", "value": str(q), "label": "por dia"},
                    {"t": "icons", "name": i["icon"], "count": q, "perRow": 5, "size": 120} if q <= 10 else {"t": "icon", "name": i["icon"], "size": 220}]))
        S.append(sc(f"Cada {i['un']} por {ext(p)} reais.", [{"t": "icon", "name": i["icon"], "size": 200}, {"t": "stat", "op": "×", "value": brl(p), "color": "mint"}, chip("preço de venda")]))
        S.append(sc(f"São {ext(dia)} reais por dia, vezes {ext(d)} dias. Dá {ext(fat)} reais.",
                    [{"t": "stat", "value": brl(dia), "label": "por dia"}, {"t": "stat", "op": "×", "value": str(d), "label": "dias no mês"}, {"t": "line"}, big(brl(fat), "mint", 200), chip("faturamento", "mint")]))
    else:
        S.append(sc(f"Faz a conta. {cap(ext(q))} {i['pl']}.", [chip("faz a conta", "mint"), {"t": "stat", "value": str(q), "label": i["pl"]},
                    {"t": "icons", "name": icn, "count": q, "perRow": 4, "size": 140}]))
        S.append(sc(f"Cada {i['un']} {i['verbo']} {ext(p)} reais por mês.", [{"t": "icon", "name": icn, "size": 200}, {"t": "stat", "op": "×", "value": brl(p), "color": "mint"}, chip("por " + i["un"])]))
        S.append(sc(f"Dá {ext(fat)} reais por mês.", [{"t": "line"}, big(brl(fat), "mint", 220), chip("faturamento", "mint")]))
    S.append(sc(f"Agora desconta o custo: uns {ext(c)} reais por {i['un']}.",
                [chip("agora desconta", "orange"), {"t": "stat", "op": "−", "value": brl(c), "label": "por " + i["un"], "color": "orange"}, chip("o custo de cada um")]))
    S.append(sc(f"Sobram {ext(lucro)} reais de lucro no mês.", [chip("lucro", "mint"), {"t": "line"}, big(brl(lucro), "mint", 220), chip("por mês", "mint")]))
    S.append(sc(f"E se você fizer só metade? Ainda são {ext(meio)} reais.", [chip("e se for só metade?"), big(brl(meio), "mint", 200), chip("ainda vale a pena", "mint")]))
    S.append(sc("Pra ganhar mais: " + i["extras_f"][0].lower() + i["extras_f"][1:], [chip("pra ganhar mais", "mint")] + [chip(x) for x in i["extras"]]))
    S.append(sc("Primeiro cliente? " + i["passos_f"], [chip("primeiro cliente", "mint")] + [chip(x, "mint" if k == 2 else None) for k, x in enumerate(i["passos"])]))
    S.append(sc(i["erro_f"], [chip("o erro", "orange"), {"t": "icon", "name": "x", "size": 190}] + [{"t": "strike", "text": x} for x in i["erro"][:3]]))
    S.append(sc("Comenta RENDA que eu te mando o passo a passo completo.", [{"t": "icon", "name": "chat", "size": 240}, big("RENDA", "mint", 200), chip("comente e receba o guia")]))
    legenda = (f"{hookA.rstrip('.')} 🔥\n\nFaz a conta: faturamento de {brl(fat)}, custo de {brl(c)} por {i['un']}, lucro de {brl(lucro)} no mês. "
               f"Veja no vídeo o erro que derruba o lucro.\n\n💬 Comente RENDA que eu te mando o passo a passo!\n\n"
               f"💡 Valores ilustrativos: o resultado depende da sua região e do seu esforço.\n\n#rendaextra #empreendedorismo #negociodebairro #ganhardinheiro")
    return {"slug": i["slug"], "handle": "@renda272026", "conta": f"faturamento {brl(fat)}, lucro {brl(lucro)}", "legenda_post": legenda, "scenes": S}


if __name__ == "__main__":
    for i in IDEIAS:
        r = montar(i)
        json.dump(r, open(os.path.join(ROOT, "roteiros", i["slug"] + ".json"), "w"), ensure_ascii=False, indent=1)
        pal = sum(len(s["fala"].split()) for s in r["scenes"])
        print(f"{i['slug']:30s} {len(r['scenes'])} cenas, {pal:3d} palavras | {r['conta']}")
