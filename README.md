# CATAN · La isla nos espera

Aplicación web en español para **cuatro jugadores**, con tablero 3D, vista superior, salas por código y manos privadas. Implementada con TypeScript, React, Three.js, Node.js y Socket.IO. El arte y los modelos del tablero se generan con código; no necesitas descargar imágenes ni modelos.

## Abrir en este equipo

Haz doble clic en **`Iniciar Catan.cmd`**. Se abre el navegador en **http://localhost:3000**. Mantén abierta la ventana del servidor mientras juegas. Si el servidor ya está funcionando, el acceso directo abre la aplicación existente.

Las dependencias ya están instaladas. En una copia nueva necesitas Node.js 22 o superior y ejecutar:

```sh
npm install
npm run build
npm start
```

Para desarrollo con recarga automática:

```sh
npm run dev
```

También puedes iniciar directamente, sin npm:

```sh
node node_modules/tsx/dist/cli.mjs server/index.ts
```

## Jugar con amigos

1. Escribe tu nombre, elige uno de los **10 animales** y pulsa **Crear mi isla**.
2. Pulsa **Invitar amigos → Copiar enlace para amigos**. Al abrirse desde `localhost`, se prefiere una dirección de red local para compartir. `localhost` solo sirve en el equipo del servidor.
3. Los demás abren el enlace: el código de esa misma sala aparece rellenado. Escriben su nombre, eligen su animal y pulsan **Entrar a la sala**. También pueden elegir **Unirme a amigos** y escribir el código manualmente. Cada persona debe usar su propio dispositivo o perfil de navegador.
4. Cuando haya cuatro jugadores, el anfitrión pulsa **Comenzar aventura**. También puede completar los asientos con bots.
5. Para practicar solo, usa **Jugar con 3 bots** en el inicio.

En una red local, todos deben estar conectados a la misma red y poder alcanzar el puerto 3000 del servidor. Si Windows muestra un aviso del firewall, el propietario del equipo decide si permite Node.js en su red privada.

Para acceder a través de Internet, despliega el servidor completo en un alojamiento con Node.js, WebSockets y disco persistente (por ejemplo, un VPS). La carpeta `dist` por sí sola no contiene el servidor multijugador. Puedes configurar el puerto mediante `PORT`. Esta entrega funciona localmente; no está publicada en Internet.

## Tablero y reglas

Cada partida nueva genera otra distribución aleatoria de terrenos, números y tipos de puerto. Los cuatro jugadores de la misma sala comparten el mismo tablero, que no cambia durante la partida ni al reconectarse. Los números 6 y 8 no quedan en terrenos adyacentes.

El mapa incluye relieve geométrico y texturas propias para bosques densos, campos de trigo en hileras, praderas con ovejas, cerros de arcilla, montañas nevadas y dunas. El mar tiene oleaje animado y los puertos incluyen veleros con el recurso y la relación de cambio. Las animaciones ambientales respetan la preferencia de movimiento reducido del sistema.

Los avatares disponibles son zorro, gato, perrito, conejo, panda, osito, ciervo, búho, tigre y pingüino. Se ven junto al nombre en la columna de jugadores, se guardan con la partida y se recuperan al volver. Las partidas anteriores a esta función reciben un avatar predeterminado sin perder su progreso.

- **3D:** arrastra para girar; rueda del ratón o gesto de pinza para acercar. Los botones de cámara permiten restaurarla y girarla automáticamente.
- **2D:** vista cenital del mismo tablero y partida.
- **Construcción:** elige la pieza en el panel derecho y luego una ubicación iluminada. También hay una lista de ubicaciones para usar con teclado.
- **Mano privada:** solo tú recibes tus recursos y cartas de desarrollo. Los demás ven únicamente los totales de cartas y la puntuación pública.
- **Objetivo:** alcanza 10 puntos en tu turno. Poblados, ciudades, puntos ocultos, ruta más larga y mayor ejército cuentan automáticamente.

Incluye el juego base de 19 terrenos y 9 puertos: colocación inicial en orden 1–2–3–4–4–3–2–1, regla de distancia, producción, 95 recursos limitados por banco, límites de piezas, descartes con un 7, ladrón y robo aleatorio, comercio entre jugadores, banco 4:1, puertos 3:1 y 2:1, 25 cartas de desarrollo (caballero, caminos, abundancia, monopolio, victoria), ruta más larga con cruces, bloqueos y empates, mayor ejército y victoria. Las cartas de desarrollo respetan su turno de compra y el límite de una por turno. Se pueden jugar antes de tirar los dados.

Las ofertas de comercio las inicia el jugador activo y cualquier rival con recursos suficientes puede aceptarlas. Las negociaciones se pueden conversar en la bitácora de la mesa. Los bots construyen, comercian con el banco, usan desarrollo, mueven el ladrón y juegan hasta la victoria; son rivales sencillos para practicar y no aceptan ofertas de comercio de los humanos.

Referencia de la implementación: [reglas y almanaque del juego base de CATAN](https://www.catan.com/sites/default/files/2021-06/catan_base_rules_2020_200707.pdf). No incluye expansiones.

## Recuperación de partidas

El servidor guarda cada acción en `data/`. Cerrar y volver a abrir la pestaña en el mismo navegador recupera tu asiento automáticamente; también funciona tras reiniciar el servidor. No borres el almacenamiento del navegador ni `data/` si quieres conservar el acceso. **Volver al inicio** borra tu acceso guardado a esa sala. Una sala iniciada conserva los asientos de jugadores desconectados y espera su regreso.

Las claves de asiento se guardan solo en el servidor y en el navegador de su propietario. No se envían las manos rivales al cliente. Para ofrecer un servicio público con cuentas de usuario y administración de salas se recomienda añadir autenticación, HTTPS, límites por IP y una base de datos compartida. La persistencia actual está diseñada para una única instancia de servidor.

## Verificar y compilar

```sh
npm test
npm run build
```

Las pruebas verifican geometría y composición del tablero, colocación inicial, conservación de recursos, reglas de construcción y comercio, producción y escasez, descartes y ladrón, cartas de desarrollo, premios y victoria, privacidad, partidas completas con cuatro bots, conexiones de cuatro clientes, rechazo de un quinto jugador y recuperación tras reiniciar el servidor. La prueba de red usa el puerto 3107 y una carpeta temporal independiente.

## Publicar el código en GitHub

El código no requiere claves de API ni contraseñas. Las variables que utiliza el servidor son `PORT`, `NODE_ENV` y `CATAN_DATA_DIR`.

La carpeta `data/` contiene las partidas guardadas y los tokens privados que permiten recuperar los asientos de los jugadores. Está excluida por `.gitignore`, al igual que los archivos `.env`, sus variantes y archivos de claves privadas. Un futuro `.env.example` puede contener nombres de variables y valores de ejemplo, nunca credenciales reales.

Publica el proyecto mediante Git respetando `.gitignore`. Si cargas archivos manualmente desde la web de GitHub, excluye tú mismo `data/`, los archivos de credenciales, `node_modules/`, `dist/` y `dist-server/`: la carga manual no aplica las reglas de `.gitignore`. No incluyas copias de seguridad de partidas. El navegador guarda el acceso del jugador en su propio `localStorage`, fuera de los archivos del proyecto.

## Estructura

| Carpeta | Contenido |
| --- | --- |
| `shared/` | Tipos, costes y generación del tablero |
| `server/engine.ts` | Motor de reglas y serialización privada |
| `server/bots.ts` | Decisiones de los bots |
| `server/index.ts` | Salas, conexiones, persistencia y servidor web |
| `src/` | Interfaz React y escena Three.js |
| `tests/` | Pruebas del motor y conexiones reales |

Adaptación independiente para uso personal. CATAN es una marca de sus respectivos titulares. Este proyecto no está afiliado a CATAN GmbH.
