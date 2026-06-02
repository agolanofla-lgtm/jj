# Proxy Oficial — versão pronta para Netlify

Esta é a versão profissional da loja **Proxy Oficial** para publicar no Netlify com link direto.

## Login ADM inicial

- Email: `Agolanofla@gmail.com`
- Senha: `William2009@`

Depois podes mudar o email e a senha dentro do painel em **Site**.

## O que está incluído

- Site da loja com design azul/neon baseado na imagem enviada.
- Produtos para iOS e Android.
- Preços em KZ.
- Botão de compra via WhatsApp.
- Painel ADM com login.
- Criar, editar e apagar produtos.
- Editar preço, duração, destaque, estado, descrição e benefícios.
- Campo para vídeo do produto por URL.
- Editar textos do site, WhatsApp, Instagram, pagamentos, logo, email e senha ADM.
- Botão **Atualizar produtos da loja**.
- Atualização automática a cada 15 segundos.
- Dados guardados no Netlify Blobs.

## Importante sobre vídeos pesados / 50GB+

O Netlify não é indicado para guardar vídeos enormes diretamente no site. Para vídeos grandes, especialmente 50GB+, faz assim:

1. Envia o vídeo para uma plataforma externa:
   - YouTube
   - Cloudflare R2
   - Backblaze B2
   - AWS S3
   - Cloudinary
   - Google Drive público, se tiver link direto compatível
2. Copia o link do vídeo.
3. Cola no produto, no campo **Vídeo do produto URL**.

Assim o site no Netlify fica leve e o vídeo pode ter o tamanho permitido pela plataforma externa.

## Como publicar no Netlify sem erros

### Opção recomendada: GitHub + Netlify

1. Cria uma conta no GitHub.
2. Cria um repositório novo.
3. Envia todos os arquivos desta pasta `proxy-oficial-netlify` para o repositório.
4. No Netlify, clica em **Add new site** > **Import an existing project**.
5. Escolhe o repositório.
6. Configura assim:

```text
Build command: npm run build
Publish directory: public
Functions directory: netlify/functions
```

O arquivo `netlify.toml` já tem estas configurações.

### Variáveis opcionais no Netlify

Em **Site configuration > Environment variables**, podes colocar:

```text
ADMIN_EMAIL=Agolanofla@gmail.com
ADMIN_PASSWORD=William2009@
SESSION_SECRET=coloca-uma-chave-grande-e-secreta-aqui
```

Se não colocares, o site usa o login inicial acima.

## Estrutura do projeto

```text
proxy-oficial-netlify/
  package.json
  netlify.toml
  public/
    index.html
    assets/
      logo.jpeg
  netlify/
    functions/
      api.js
```

## Painel ADM

Depois de publicar no Netlify, abre:

```text
https://teu-site.netlify.app/#admin
```

## Observação sobre Netlify Drop

Para o painel ADM funcionar com banco de dados e funções, não uses apenas o arrastar-e-soltar simples do Netlify Drop. Usa GitHub conectado ao Netlify ou Netlify CLI, porque o Netlify precisa instalar as dependências e ativar as Functions.
