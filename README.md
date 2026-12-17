# TikTok Seller Video Filter

**[English](#english)** · **[Português](#português)**

---

## English

A userscript that adds a video column and a video filter to the TikTok Shop Seller Center product manager, so you can quickly find the listings that still need a video.

### Features

- Video column in the product table
- Filter: all, with video, without video
- Full list across all pages, with a link to edit each product
- Progress bar while checking
- Local cache: known videos show instantly and are then revalidated
- Icon-only interface, so it works in any language

| Symbol | Meaning |
|:---:|---|
| <img src="docs/with-video.svg" width="22" alt="with-video"> | Product has a video (column, filter and counter) |
| <img src="docs/no-video.svg" width="22" alt="no-video"> | Product has no video |
| <img src="docs/checking.svg" width="22" alt="checking"> | Checking |
| <img src="docs/column.svg" width="22" alt="column"> | Video column header |
| <img src="docs/all.svg" width="22" alt="all"> | Filter: show all |
| <img src="docs/list.svg" width="22" alt="list"> | Full list for the current filter, across all pages |
| <img src="docs/recheck.svg" width="22" alt="recheck"> | Check everything again |
| <img src="docs/error.svg" width="22" alt="error"> | Request failed (details in the browser console) |

### Install

1. Install [Tampermonkey](https://www.tampermonkey.net/).
2. On Chromium browsers, allow user scripts if the extension asks for it (extension details or developer mode).
3. Open **[tiktok-seller-video-filter.user.js](https://raw.githubusercontent.com/Dario-Dev-Labs/tiktok-seller-video-filter/main/tiktok-seller-video-filter.user.js)** and click **Install**.
4. Go to <https://seller-br.tiktok.com/product/manage> and reload the page.

Keep only one copy of the script enabled.

### How it works

The script reads the product list of the current tab and then checks each product, one at a time, to see whether the listing has a video. Results are cached in Tampermonkey storage.

"Video" means the video attached to the product listing, not creator videos that tag the product.

### Privacy

It only calls the Seller Center's own endpoints, using your logged-in session. No data is sent to any other server by the script.

### Limitations

- Enabled only for `seller-br.tiktok.com` (Brazil). Other regions are untested.
- It relies on internal TikTok endpoints and page structure, which can change without notice.
- Not affiliated with or endorsed by TikTok.

---

## Português

Userscript que adiciona uma coluna e um filtro de vídeo no gerenciador de produtos da Central do Vendedor do TikTok Shop, para você achar rápido os anúncios que ainda precisam de vídeo.

### Recursos

- Coluna de vídeo na tabela de produtos
- Filtro: todos, com vídeo, sem vídeo
- Lista completa de todas as páginas, com link para editar cada produto
- Barra de progresso durante a verificação
- Cache local: os vídeos já conhecidos aparecem na hora e depois são revalidados
- Interface só com símbolos, para funcionar em qualquer idioma

| Símbolo | Significado |
|:---:|---|
| <img src="docs/with-video.svg" width="22" alt="with-video"> | Produto com vídeo (coluna, filtro e contador) |
| <img src="docs/no-video.svg" width="22" alt="no-video"> | Produto sem vídeo |
| <img src="docs/checking.svg" width="22" alt="checking"> | Verificando |
| <img src="docs/column.svg" width="22" alt="column"> | Título da coluna de vídeo |
| <img src="docs/all.svg" width="22" alt="all"> | Filtro: mostrar todos |
| <img src="docs/list.svg" width="22" alt="list"> | Lista completa do filtro atual, de todas as páginas |
| <img src="docs/recheck.svg" width="22" alt="recheck"> | Verificar tudo de novo |
| <img src="docs/error.svg" width="22" alt="error"> | Falha na consulta (detalhes no console do navegador) |

### Instalação

1. Instale o [Tampermonkey](https://www.tampermonkey.net/).
2. Em navegadores Chromium, permita os scripts de usuário se a extensão pedir (detalhes da extensão ou modo de desenvolvedor).
3. Abra o **[tiktok-seller-video-filter.user.js](https://raw.githubusercontent.com/Dario-Dev-Labs/tiktok-seller-video-filter/main/tiktok-seller-video-filter.user.js)** e clique em **Instalar**.
4. Acesse <https://seller-br.tiktok.com/product/manage> e recarregue a página.

Deixe só uma cópia do script ativada.

### Como funciona

O script lê a lista de produtos da aba atual e consulta um produto por vez para saber se o anúncio tem vídeo. O resultado fica guardado no armazenamento do Tampermonkey.

"Vídeo" é o vídeo do próprio anúncio, não os vídeos de criadores que marcam o produto.

### Privacidade

Ele só chama os endereços da própria Central do Vendedor, usando a sua sessão logada. O script não envia dados para nenhum outro servidor.

### Limitações

- Ativado apenas em `seller-br.tiktok.com` (Brasil). Outras regiões não foram testadas.
- Depende de endereços internos e da estrutura da página do TikTok, que podem mudar sem aviso.
- Sem vínculo ou endosso do TikTok.

---

## Author / Autor

**Otávio Dario** · [GitHub](https://github.com/otaviodario) · [Dario Dev Labs](https://github.com/Dario-Dev-Labs)

## License / Licença

[MIT](LICENSE)
