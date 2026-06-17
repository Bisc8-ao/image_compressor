# Image Compressor

Compressor de imagens com Node.js e [Sharp](https://sharp.pixelplumbing.com/). Comprime todas as imagens da pasta `input/` para a pasta `output/` respeitando um tamanho máximo definido.

## Uso

```bash
node index.js <maxSize> [options]
```

Coloca as imagens em `input/` e corre:

```bash
node index.js 500KB
```

O resultado sai em `output/` com o sufixo `_compressed`.

## Argumentos

| Argumento | Descrição |
|-----------|-----------|
| `maxSize` | Tamanho máximo por imagem. Ex: `500KB`, `2MB`, `1048576` (bytes) |

## Opções

| Opção | Descrição |
|-------|-----------|
| `-f, --format <formato>` | Formato de saída: `jpeg`, `png`, `webp`, `avif`, `tiff` |
| `-w, --width <px>` | Largura em pixels |
| `-h, --height <px>` | Altura em pixels |
| `-p, --percent <n>` | Redimensiona por percentagem. Ex: `50` = metade, `200` = dobro |
| `-q, --initial-quality <n>` | Qualidade inicial da compressão (default: `100`) |
| `-m, --min-quality <n>` | Qualidade mínima permitida (default: `10`) |
| `--help` | Mostra a ajuda |

## Exemplos

```bash
# Comprimir todas as imagens para no máximo 300KB
node index.js 300KB

# Reduzir para 50% do tamanho original, máx 200KB
node index.js 200KB -p 50

# Redimensionar para largura 800px
node index.js 500KB -w 800

# Redimensionar para altura 600px
node index.js 500KB -h 600

# Definir largura e altura específicas
node index.js 400KB -w 800 -h 600

# Converter todas para WebP com máx 100KB
node index.js 100KB -f webp

# Reduzir 30% e converter para WebP
node index.js 100KB -p 30 -f webp
```

## Como funciona

O compressor usa **binary search** na qualidade (entre `min-quality` e `initial-quality`) para encontrar o melhor equilíbrio entre qualidade visual e tamanho do ficheiro. Se mesmo na qualidade mínima o ficheiro exceder o limite, é usado o menor tamanho possível e exibido um aviso.
