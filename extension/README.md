# Conformance Helper

Extensão Chrome (MV3) para a suite de conformance Open Finance Brasil (`web.conformance.directory.openbankingbrasil.org.br`), página `log-detail.html`.

## Instalar

1. `chrome://extensions` → ative **Modo do desenvolvedor**.
2. **Carregar sem compactação** → selecione esta pasta (`extension/`).
3. Recarregue a página do log.

## O que faz

- Abre todos os blocos colapsáveis (uma vez; se você recolher, não reabre).
- Decodifica JWTs (header + payload) no lugar; botão **JWT cru** alterna e **copiar JWT** copia o original. JWT inválido/JWE fica intacto.
- No cabeçalho de cada request/response: **cURL completo** (quoting seguro, mTLS incluído) e **fapi-id**. Não há botão "copiar todos".
- Coluna fixa à direita com os **steps** do teste (só os títulos): hora, ✓/✗/⚠ calculado pelas entradas de cada step, clique leva ao step. Filtro por nome e "só falhas/avisos".
- Histórico dos testes do plano (passou/falhou/faltam), botões ↓ Fim / ↑ Topo e "Acompanhar" (segue o fim do log; rolar para cima desliga).
- **Auto-proceed** (chave no painel, desligada por padrão, vale para todos os planos): quando aparece **Proceed with test** (GET), abre o link numa guia nova e avisa o servidor, igual ao botão nativo. Botão POST continua manual.
- **Parar teste**: botão vermelho no painel (pede confirmação) enquanto o teste roda; faz `DELETE /api/runner/{id}`, o mesmo que o Stop nativo.
- Idiomas: en (padrão) e pt-BR, conforme o idioma do navegador. Para outro idioma, copie `_locales/en` e traduza.
- Notificação do Chrome quando o teste **precisa de você**, finaliza ou é interrompido (clicar foca a aba).

## Auto-continuar

Chave no painel, **desligada por padrão**, guardada por plano.

- Só avança quando o teste termina `PASSED` e sem "IMAGE REQUIRED".
- Nunca sai do plano; ao acabar os módulos, avisa "Plano concluído" e desliga.
- Qualquer outro resultado (FAILED, WARNING, interrompido…) desliga e notifica o motivo.
- Só age numa **transição observada na página**: abrir um log já finalizado não inicia nada (aparece o botão manual **Continuar agora**).
- No teste novo, clica **Start** sozinho quando o botão aparece.

## Limites conhecidos

- Aba oculta por vários minutos pode ter o polling (5 s) reduzido pelo Chrome (~1 min).
- O estado "precisa de você" vem do DOM da página, não da API.
- Testes: `cd extension && npm test` (Node ≥ 18).
