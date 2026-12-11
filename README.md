# Cotizador LM

El cotizador asigna el folio definitivo cuando guarda la cotización. Cada guardado registra el PDF original y los datos del historial en un mismo commit de GitHub. Abre el mismo sitio desde cualquier equipo y usa **Historial** para buscar por folio, cliente o empresa y volver a abrir o descargar el PDF.

## Configurar GitHub

1. [Crea un repositorio nuevo](https://github.com/new), por ejemplo `Cotizador-LM-Archivo`. Selecciona **Private** y marca **Add a README file** para que GitHub cree la rama inicial. Este repositorio guardará los datos de clientes. El proyecto que despliegas sigue siendo el repositorio del código.
2. En GitHub, abre **Settings → Developer settings → Personal access tokens → Fine-grained tokens** y genera un token. Elige la cuenta propietaria del repositorio, selecciona **Only select repositories** y agrega únicamente el repositorio privado de archivo. En **Repository permissions**, da **Contents → Read and write**. Copia el token al guardarlo. [Guía de tokens de GitHub](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)
3. Confirma el folio más alto que ya emitiste, incluidos otros equipos y archivos enviados. Si fue `20610`, escribe `20610` como valor inicial y el primer guardado será `20611`. Para comenzar desde el folio 1, usa `0`.

## Configurar el cotizador

En Vercel, agrega estas variables en **Project → Settings → Environment Variables**, en **Production**. Guarda el token como secreto. Despliega la versión que contiene este cambio después de agregar las variables. [Guía de variables en Vercel](https://vercel.com/docs/environment-variables/managing-environment-variables)

| Variable | Valor |
| --- | --- |
| `QUOTE_GITHUB_REPOSITORY` | Propietario y nombre del repositorio privado, por ejemplo `Hugo-DevM/Cotizador-LM-Archivo`. |
| `QUOTE_GITHUB_TOKEN` | Token de GitHub del paso 2. |
| `QUOTE_GITHUB_BRANCH` | Rama inicial del repositorio privado. Si es `main`, puedes omitir la variable. |
| `QUOTE_INITIAL_LAST_NUMBER` | Folio más alto ya emitido. Se utiliza al iniciar el archivo. |

Cada equipo entra directamente a la misma URL HTTPS. El servidor usa el token para acceder al repositorio privado. Guarda ese token fuera del código y de mensajes de chat. Si la URL de Vercel es pública, cualquiera que tenga el enlace puede usar el cotizador y abrir el historial.

Al guardar la primera cotización, GitHub mostrará `cotizaciones.json` y la carpeta `pdf/`. El historial se llena con las cotizaciones que guardes con esta versión. Si el guardado se interrumpe, usa **Reintentar guardado** en la misma vista. Si ya cerraste la pestaña, consulta **Historial** antes de emitir de nuevo.

### Desarrollo local

Crea `.env.local` con las variables de la tabla, instala con `npm ci` y ejecuta `npm run dev`. Usa un repositorio privado de prueba para que los folios de producción sigan reservados para cotizaciones reales. En Windows, agrega `CHROME_EXECUTABLE_PATH` con la ruta local a Chrome o Edge para generar PDFs. Abre `http://localhost:3000`.
