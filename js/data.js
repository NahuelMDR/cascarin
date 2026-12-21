(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TamaData = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const COLORS = [
    { id:'menta', name:'Menta', body:'#7fe0b2', dark:'#2f9e6e', belly:'#eafff3', cheek:'#ffb3c7' },
    { id:'cielo', name:'Cielo', body:'#8fd0ff', dark:'#3b82c4', belly:'#eef8ff', cheek:'#ffb3c7' },
    { id:'rosa', name:'Rosa', body:'#ffb3d9', dark:'#d95d9e', belly:'#fff0f7', cheek:'#ff8fab' },
    { id:'sol', name:'Sol', body:'#ffd66e', dark:'#d99a16', belly:'#fff7dc', cheek:'#ffab91' },
    { id:'uva', name:'Uva', body:'#c4a7ff', dark:'#7c5cbf', belly:'#f3edff', cheek:'#ffb3c7' },
    { id:'coral', name:'Coral', body:'#ffab91', dark:'#d96a4a', belly:'#fff1ea', cheek:'#ff8a80' }
  ];
  const BASICS = {
    food:{id:'food',name:'Comida rica',icon:'🍙',price:8,sell:3,desc:'Llena la barriga.'},
    sweet:{id:'sweet',name:'Dulce',icon:'🍬',price:6,sell:2,desc:'Alegría rápida, sin abusar.'},
    medicine:{id:'medicine',name:'Medicina',icon:'💊',price:18,sell:7,desc:'Cura cuando está malito.'},
    fertilizer:{id:'fertilizer',name:'Abono mágico',icon:'✨',price:14,sell:5,desc:'Adelanta un cultivo 45 minutos.'}
  };
  const ACCESSORIES = [
    {id:'lazo',name:'Lazo',icon:'🎀',price:45,sell:18},
    {id:'gorra',name:'Gorra',icon:'🧢',price:60,sell:24},
    {id:'gafas',name:'Gafas de sol',icon:'🕶️',price:80,sell:32},
    {id:'bufanda',name:'Bufanda',icon:'🧣',price:70,sell:28},
    {id:'corona',name:'Corona',icon:'👑',price:180,sell:72},
    {id:'flor',name:'Flor',icon:'🌸',price:35,sell:14}
  ];
  const CROPS = {
    lechuga:{id:'lechuga',name:'Lechuga',icon:'🥬',seedPrice:4,sell:5,minutes:3,yield:3},
    zanahoria:{id:'zanahoria',name:'Zanahoria',icon:'🥕',seedPrice:5,sell:7,minutes:10,yield:2},
    tomate:{id:'tomate',name:'Tomate',icon:'🍅',seedPrice:6,sell:9,minutes:25,yield:2},
    fresa:{id:'fresa',name:'Fresa',icon:'🍓',seedPrice:8,sell:13,minutes:60,yield:2},
    maiz:{id:'maiz',name:'Maíz',icon:'🌽',seedPrice:9,sell:15,minutes:120,yield:2},
    calabaza:{id:'calabaza',name:'Calabaza',icon:'🎃',seedPrice:12,sell:22,minutes:300,yield:1},
    seta:{id:'seta',name:'Seta brillante',icon:'🍄',seedPrice:16,sell:30,minutes:480,yield:1}
  };
  const RECIPES = [
    {id:'ensalada',name:'Ensalada fresca',icon:'🥗',ingredients:{lechuga:1,tomate:1},hunger:38,joy:8,bonus:'salud',sell:18},
    {id:'sopa',name:'Sopa de la abuela',icon:'🍲',ingredients:{zanahoria:1,maiz:1},hunger:45,joy:6,bonus:'energia',sell:24},
    {id:'batido',name:'Batido de fresa',icon:'🥤',ingredients:{fresa:2},hunger:28,joy:16,bonus:'alegria',sell:22},
    {id:'tarta',name:'Tarta de calabaza',icon:'🥧',ingredients:{calabaza:1,fresa:1},hunger:55,joy:14,bonus:'experiencia',sell:38},
    {id:'salteado',name:'Salteado del huerto',icon:'🍳',ingredients:{lechuga:1,zanahoria:1,maiz:1},hunger:50,joy:10,bonus:'salud',sell:30},
    {id:'banquete',name:'Banquete de seta brillante',icon:'🍱',ingredients:{seta:1,tomate:1,maiz:1},hunger:70,joy:20,bonus:'experiencia',sell:55,secret:true}
  ];
  const SPECIALS = [
    {id:'pastel',name:'Pastel de celebración',icon:'🍰',price:30,sell:12,hunger:45,joy:22,bonus:'alegria'},
    {id:'zumo',name:'Zumo arcoíris',icon:'🧃',price:22,sell:9,hunger:25,joy:14,bonus:'energia'},
    {id:'galleta',name:'Galleta con chispas',icon:'🍪',price:16,sell:6,hunger:22,joy:12,bonus:'experiencia'}
  ];
  const SKILLS = {
    reflejos:{name:'Reflejos',icon:'⭐',desc:'Sube atrapando estrellas.'},
    agilidad:{name:'Agilidad',icon:'🐍',desc:'Sube jugando a La serpiente.'},
    cuidado:{name:'Cuidado',icon:'💚',desc:'Sube cuidando, regando y cocinando.'},
    expresion:{name:'Expresión',icon:'🎭',desc:'Sube con caricias, deseos y visitas.'}
  };
  const TRAITS = [
    {id:'goloso',name:'Goloso',icon:'🍬',counter:'sweets',threshold:5,effect:'Los dulces le alegran un poco más.'},
    {id:'jugueton',name:'Juguetón',icon:'🎈',counter:'games',threshold:4,effect:'Los minijuegos le alegran un poco más.'},
    {id:'dormilon',name:'Dormilón',icon:'💤',counter:'sleeps',threshold:4,effect:'Recupera energía durmiendo un poco más rápido.'},
    {id:'limpio',name:'Limpio',icon:'🫧',counter:'baths',threshold:4,effect:'El baño le deja especialmente contento.'},
    {id:'carinoso',name:'Cariñoso',icon:'💗',counter:'caresses',threshold:8,effect:'Las caricias le alegran un poco más.'},
    {id:'hortelano',name:'Hortelano',icon:'🌱',counter:'harvests',threshold:4,effect:'A veces cosecha una pieza extra.'}
  ];
  const MISSION_POOL = [
    {id:'alimenta',tag:'feed',name:'Dale de comer',target:2,reward:14},
    {id:'caricias',tag:'caress',name:'Hazle caricias',target:3,reward:12},
    {id:'juega',tag:'game',name:'Juega a un minijuego',target:1,reward:16},
    {id:'bano',tag:'bath',name:'Báñalo o límpialo',target:1,reward:12},
    {id:'riega',tag:'water',name:'Riega un bancal',target:2,reward:14},
    {id:'planta',tag:'plant',name:'Planta una semilla',target:1,reward:14},
    {id:'cosecha',tag:'harvest',name:'Cosecha del huerto',target:1,reward:18},
    {id:'cocina',tag:'cook',name:'Cocina un plato',target:1,reward:18},
    {id:'compra',tag:'buy',name:'Compra algo en la tienda',target:1,reward:10},
    {id:'deseo',tag:'wish',name:'Cumple un deseo',target:1,reward:20},
    {id:'decora',tag:'decor',name:'Compra o cambia una decoración',target:1,reward:16},
    {id:'visita',tag:'visit',name:'Visita a otro cascarín',target:1,reward:16}
  ];
  const ACHIEVEMENTS = [
    ['primera-comida','Primer bocado','Dale de comer por primera vez.','feeds',1],
    ['diez-comidas','Barriga feliz','Dale de comer 10 veces.','feeds',10],
    ['caricias-10','Mimos sin fin','Hazle 10 caricias.','caresses',10],
    ['bano-5','Como los chorros del oro','Báñalo 5 veces.','baths',5],
    ['juegos-5','A jugar','Juega 5 minijuegos.','games',5],
    ['juegos-25','Jugador experto','Juega 25 minijuegos.','games',25],
    ['primera-cosecha','Primera cosecha','Cosecha tu primer bancal.','harvests',1],
    ['cosechas-15','Huerto en marcha','Cosecha 15 bancales.','harvests',15],
    ['primer-plato','Primer plato','Cocina tu primera receta.','cooks',1],
    ['platos-10','Cocinero de la casa','Cocina 10 platos.','cooks',10],
    ['deseos-5','Deseos cumplidos','Cumple 5 deseos.','wishes',5],
    ['misiones-10','Racha diaria','Reclama 10 misiones diarias.','missions',10],
    ['compras-10','Cliente habitual','Compra 10 cosas.','buys',10],
    ['ventas-5','Buen trato','Vende 5 sobrantes.','sells',5],
    ['nivel-5','Creciendo','Llega al nivel 5.','level',5],
    ['nivel-10','Ya es mayor','Llega al nivel 10.','level',10],
    ['primera-decoracion','Mi rincón','Compra tu primera decoración.','decorBuys',1],
    ['visitas-5','Buen vecino','Haz 5 gestos de visita.','visitGestures',5]
  ].map(a=>({id:a[0],name:a[1],desc:a[2],counter:a[3],threshold:a[4]}));
  const STAGES = [
    {id:'bebe',name:'Bebé',xp:0,size:0.72},
    {id:'nino',name:'Niño',xp:150,size:0.88},
    {id:'joven',name:'Joven',xp:500,size:1},
    {id:'adulto',name:'Adulto',xp:1200,size:1.12}
  ];
  const VARIANTS = {
    clasica:{name:'Clásica',icon:'🌿'}, reflejos:{name:'Veloz',icon:'⭐'},
    agilidad:{name:'Ágil',icon:'🌀'}, cuidado:{name:'Dulce',icon:'💚'}, expresion:{name:'Artista',icon:'🎭'}
  };
  const WISHES = [
    {tag:'feed',text:'Tengo hambre… ¿algo rico?'},
    {tag:'caress',text:'¿Me haces una caricia?'},
    {tag:'game',text:'¡Quiero jugar un rato!'},
    {tag:'bath',text:'Me apetece un baño con burbujas.'},
    {tag:'harvest',text:'¿Miramos si hay algo en el huerto?'},
    {tag:'cook',text:'Huele a que hoy toca cocinar.'},
    {tag:'buy',text:'¿Pasamos por la tienda?'}
  ];
  // --- B1: rincón-casa, carcasa y social mínimo ---
  // Precios amables frente al ingreso diario (misiones, deseo y minijuegos):
  // la mayoría entre 30 y 90 monedas y alguna pieza especial de 140 a 150.
  // La reventa es siempre ~40% del precio, nunca da beneficio. En cada hueco
  // hay una pieza inicial gratuita (price 0) que ya viene en la partida.
  const HOME_SLOTS = [
    {id:'pared',name:'Pared',icon:'🎨'},
    {id:'suelo',name:'Suelo',icon:'🟫'},
    {id:'ventana',name:'Ventana',icon:'🪟'},
    {id:'mueble',name:'Mueble',icon:'🪑'},
    {id:'luz',name:'Luz',icon:'💡'},
    {id:'planta',name:'Planta',icon:'🪴'},
    {id:'cuadro',name:'Cuadro',icon:'🖼️'},
    {id:'alfombra',name:'Alfombra',icon:'🧶'}
  ];
  const DECOR = [
    // Pared: look {a,b} = colores del degradado.
    {id:'pared-crema',slot:'pared',name:'Pared crema',icon:'🎨',price:0,sell:0,look:{a:'#fff6e0',b:'#ffe3ba'}},
    {id:'pared-menta',slot:'pared',name:'Pared menta suave',icon:'🌿',price:40,sell:16,look:{a:'#dff7e8',b:'#a9e6c3'}},
    {id:'pared-atardecer',slot:'pared',name:'Pared atardecer',icon:'🌇',price:60,sell:24,look:{a:'#ffe0c2',b:'#ffb08a'}},
    {id:'pared-noche',slot:'pared',name:'Pared noche estrellada',icon:'🌌',price:140,sell:56,look:{a:'#3b4371',b:'#1d2340'}},
    // Suelo: look {a,b} = colores del degradado.
    {id:'suelo-madera',slot:'suelo',name:'Suelo de madera clara',icon:'🪵',price:0,sell:0,look:{a:'#e8c39a',b:'#d3a271'}},
    {id:'suelo-terracota',slot:'suelo',name:'Suelo de terracota',icon:'🧱',price:35,sell:14,look:{a:'#e8a17c',b:'#c97a54'}},
    {id:'suelo-musgo',slot:'suelo',name:'Suelo verde musgo',icon:'🌱',price:55,sell:22,look:{a:'#a8d5a2',b:'#6fae6b'}},
    {id:'suelo-mosaico',slot:'suelo',name:'Suelo mosaico de río',icon:'💠',price:80,sell:32,look:{a:'#bfe3f2',b:'#7fb8d9'}},
    // Ventana: look {a,b} = colores del cielo que se ve.
    {id:'ventana-sol',slot:'ventana',name:'Ventana de sol',icon:'☀️',price:0,sell:0,look:{a:'#bfe9ff',b:'#fff3c4'}},
    {id:'ventana-lluvia',slot:'ventana',name:'Ventana de lluvia suave',icon:'🌦️',price:45,sell:18,look:{a:'#c3d4e6',b:'#eef4fa'}},
    {id:'ventana-bosque',slot:'ventana',name:'Ventana al bosque',icon:'🌳',price:65,sell:26,look:{a:'#cdeecb',b:'#8fd0a0'}},
    {id:'ventana-aurora',slot:'ventana',name:'Ventana de aurora',icon:'🌠',price:150,sell:60,look:{a:'#2c3e70',b:'#7fe0c3'}},
    // Resto de huecos: look {} y se pinta el icono.
    {id:'mueble-banquito',slot:'mueble',name:'Banquito de madera',icon:'🪑',price:0,sell:0,look:{}},
    {id:'mueble-sillon',slot:'mueble',name:'Sillón de lectura',icon:'🛋️',price:75,sell:30,look:{}},
    {id:'mueble-estanteria',slot:'mueble',name:'Estantería de cuentos',icon:'📚',price:85,sell:34,look:{}},
    {id:'mueble-escritorio',slot:'mueble',name:'Escritorio redondo',icon:'💻',price:90,sell:36,look:{}},
    {id:'luz-velita',slot:'luz',name:'Velita tranquila',icon:'🕯️',price:0,sell:0,look:{}},
    {id:'luz-lampara-papel',slot:'luz',name:'Lámpara de papel',icon:'🏮',price:30,sell:12,look:{}},
    {id:'luz-guirnalda',slot:'luz',name:'Guirnalda de luces',icon:'✨',price:50,sell:20,look:{}},
    {id:'luz-farolito-luna',slot:'luz',name:'Farolito de luna',icon:'🌙',price:80,sell:32,look:{}},
    {id:'planta-brote',slot:'planta',name:'Brote en maceta',icon:'🌱',price:0,sell:0,look:{}},
    {id:'planta-helecho',slot:'planta',name:'Helecho frondoso',icon:'🪴',price:30,sell:12,look:{}},
    {id:'planta-flores',slot:'planta',name:'Maceta de flores',icon:'🌸',price:50,sell:20,look:{}},
    {id:'planta-olivo',slot:'planta',name:'Olivo en miniatura',icon:'🫒',price:85,sell:34,look:{}},
    {id:'cuadro-hoja',slot:'cuadro',name:'Cuadro de una hoja',icon:'🖼️',price:0,sell:0,look:{}},
    {id:'cuadro-sol',slot:'cuadro',name:'Cuadro del sol naciente',icon:'🌅',price:35,sell:14,look:{}},
    {id:'cuadro-rio',slot:'cuadro',name:'Mapa del río',icon:'🗺️',price:65,sell:26,look:{}},
    {id:'cuadro-cometa',slot:'cuadro',name:'Cuadro del cometa',icon:'☄️',price:90,sell:36,look:{}},
    {id:'alfombra-lana',slot:'alfombra',name:'Alfombra de lana',icon:'🧶',price:0,sell:0,look:{}},
    {id:'alfombra-olas',slot:'alfombra',name:'Alfombra de olas',icon:'🌊',price:30,sell:12,look:{}},
    {id:'alfombra-flores',slot:'alfombra',name:'Alfombra de flores',icon:'🌼',price:55,sell:22,look:{}},
    {id:'alfombra-arcoiris',slot:'alfombra',name:'Alfombra arcoíris',icon:'🌈',price:85,sell:34,look:{}}
  ];
  const THEMES = [
    {id:'rincon-sereno',name:'Rincón sereno',desc:'Verdes suaves y luz de papel para descansar.',icon:'🌿',
      slots:{pared:'pared-menta',suelo:'suelo-musgo',ventana:'ventana-bosque',mueble:'mueble-sillon',
        luz:'luz-lampara-papel',planta:'planta-helecho',cuadro:'cuadro-hoja',alfombra:'alfombra-flores'}},
    {id:'atardecer-calido',name:'Atardecer cálido',desc:'Tonos tostados y guirnalda para las tardes largas.',icon:'🌇',
      slots:{pared:'pared-atardecer',suelo:'suelo-terracota',ventana:'ventana-sol',mueble:'mueble-estanteria',
        luz:'luz-guirnalda',planta:'planta-flores',cuadro:'cuadro-sol',alfombra:'alfombra-olas'}},
    {id:'noche-de-cometa',name:'Noche de cometa',desc:'Un capricho estrellado para ahorrar poco a poco.',icon:'☄️',
      slots:{pared:'pared-noche',suelo:'suelo-mosaico',ventana:'ventana-aurora',mueble:'mueble-escritorio',
        luz:'luz-farolito-luna',planta:'planta-olivo',cuadro:'cuadro-cometa',alfombra:'alfombra-arcoiris'}}
  ];
  // Carcasa moderna de juguete: color libre, patrón y pegatina se compran.
  const SHELL_COLORS = [
    {id:'menta',name:'Menta',a:'#7fe0b2',b:'#2f9e6e'},
    {id:'cielo',name:'Cielo',a:'#8fd0ff',b:'#3b82c4'},
    {id:'rosa',name:'Rosa',a:'#ffb3d9',b:'#d95d9e'},
    {id:'sol',name:'Sol',a:'#ffd66e',b:'#d99a16'},
    {id:'uva',name:'Uva',a:'#c4a7ff',b:'#7c5cbf'},
    {id:'coral',name:'Coral',a:'#ffab91',b:'#d96a4a'}
  ];
  const SHELL_PATTERNS = [
    {id:'liso',name:'Liso',price:0,sell:0},
    {id:'puntos',name:'Puntos',price:35,sell:14},
    {id:'rayas',name:'Rayas',price:40,sell:16},
    {id:'hojas',name:'Hojas',price:55,sell:22},
    {id:'estrellas',name:'Estrellas',price:65,sell:26},
    {id:'cuadros',name:'Cuadros',price:45,sell:18}
  ];
  const SHELL_STICKERS = [
    {id:'pegatina-hoja',name:'Hoja',icon:'🌱',price:0,sell:0},
    {id:'pegatina-corazon',name:'Corazón',icon:'💗',price:0,sell:0},
    {id:'pegatina-estrella',name:'Estrella',icon:'⭐',price:25,sell:10},
    {id:'pegatina-luna',name:'Luna',icon:'🌙',price:30,sell:12},
    {id:'pegatina-flor',name:'Flor',icon:'🌸',price:30,sell:12},
    {id:'pegatina-seta',name:'Seta',icon:'🍄',price:35,sell:14},
    {id:'pegatina-arcoiris',name:'Arcoíris',icon:'🌈',price:45,sell:18},
    {id:'pegatina-cometa',name:'Cometa',icon:'☄️',price:50,sell:20}
  ];
  // Sellos predefinidos del libro de visitas (sin texto libre).
  const STICKERS = [
    {id:'sello-brote',name:'Brote alegre',icon:'🌱'},
    {id:'sello-sol',name:'Sol de visita',icon:'☀️'},
    {id:'sello-corazon',name:'Corazón vecino',icon:'💗'},
    {id:'sello-estrella',name:'Estrella fugaz',icon:'⭐'},
    {id:'sello-flor',name:'Flor de paso',icon:'🌸'},
    {id:'sello-luna',name:'Luna tranquila',icon:'🌙'},
    {id:'sello-arcoiris',name:'Arcoíris breve',icon:'🌈'},
    {id:'sello-hoja',name:'Hoja de suerte',icon:'🍀'}
  ];
  // Bandeja de cositas efímeras para regalar en visitas: cada día se eligen
  // 3 y regalar no cuesta monedas (con tope diario en la lógica).
  const GIFTS = [
    {id:'ramito',name:'Ramito de flores',icon:'💐',desc:'Flores frescas del camino, solo para hoy.'},
    {id:'galleta-casera',name:'Galleta casera',icon:'🍪',desc:'Recién horneada, aún templada.'},
    {id:'concha',name:'Concha pulida',icon:'🐚',desc:'Suena a mar si te la acercas a la oreja.'},
    {id:'piedra-pintada',name:'Piedra pintada',icon:'🪨',desc:'Una piedrita con una sonrisa dibujada.'},
    {id:'tarrito-miel',name:'Tarrito de miel',icon:'🍯',desc:'Dulce y dorado, para una merienda.'},
    {id:'pluma',name:'Pluma suave',icon:'🪶',desc:'Ligera como un suspiro.'},
    {id:'semilla-sorpresa',name:'Semilla sorpresa',icon:'🌰',desc:'Nadie sabe qué brotará de ella.'},
    {id:'postal',name:'Postal dibujada',icon:'✉️',desc:'Un dibujo hecho a mano, con cariño.'}
  ];
  // Palabras vetadas en apodos (insultos y términos ofensivos comunes). La
  // comparación se hace normalizada en validateNickname(), sin acentos.
  const BANNED_WORDS = [
    'puta','puto','mierda','cabrón','cabrona','gilipollas','imbécil','idiota',
    'estúpido','estúpida','zorra','perra','maricón','bollera','joder','polla',
    'cojones','follar','porno','xxx','nazi','hitler','subnormal','retrasado',
    'retrasada','mamón','mamona','capullo','escoria','zorron','putero','hdp'
  ];
  const DEMO_NEIGHBORS = [
    {id:'demo-luna',nickname:'Luna',petName:'Mochi',color:'rosa',stage:'joven',variant:'expresion',level:7,accessory:'lazo',mood:'Contenta',visits:12,
      friendCode:'CAS-7K2P',favoriteSnack:'Batido de fresa',plantThirsty:true,
      home:{slots:{pared:'pared-atardecer',suelo:'suelo-terracota',ventana:'ventana-sol',mueble:'mueble-sillon',
        luz:'luz-guirnalda',planta:'planta-flores',cuadro:'cuadro-sol',alfombra:'alfombra-olas'}},
      shell:{color:'rosa',pattern:'puntos',sticker:'pegatina-corazon',visible:true}},
    {id:'demo-bruno',nickname:'Bruno',petName:'Turrón',color:'sol',stage:'nino',variant:'clasica',level:4,accessory:'gorra',mood:'Juguetón',visits:5,
      friendCode:'CAS-4M8R',favoriteSnack:'Galleta con chispas',plantThirsty:false,
      home:{slots:{pared:'pared-crema',suelo:'suelo-madera',ventana:'ventana-sol',mueble:'mueble-banquito',
        luz:'luz-lampara-papel',planta:'planta-brote',cuadro:'cuadro-hoja',alfombra:'alfombra-lana'}},
      shell:{color:'sol',pattern:'rayas',sticker:'pegatina-estrella',visible:true}},
    {id:'demo-kira',nickname:'Kira',petName:'Nube',color:'cielo',stage:'adulto',variant:'reflejos',level:11,accessory:'gafas',mood:'Tranquila',visits:23,
      friendCode:'CAS-9T3X',favoriteSnack:'Ensalada fresca',plantThirsty:true,
      home:{slots:{pared:'pared-noche',suelo:'suelo-mosaico',ventana:'ventana-aurora',mueble:'mueble-escritorio',
        luz:'luz-farolito-luna',planta:'planta-olivo',cuadro:'cuadro-cometa',alfombra:'alfombra-arcoiris'}},
      shell:{color:'cielo',pattern:'estrellas',sticker:'pegatina-luna',visible:true}},
    {id:'demo-teo',nickname:'Teo',petName:'Pistacho',color:'menta',stage:'bebe',variant:'cuidado',level:2,accessory:'flor',mood:'Dormilón',visits:3,
      friendCode:'CAS-6B5N',favoriteSnack:'Zumo arcoíris',plantThirsty:false,
      home:{slots:{pared:'pared-menta',suelo:'suelo-musgo',ventana:'ventana-bosque',mueble:'mueble-banquito',
        luz:'luz-velita',planta:'planta-helecho',cuadro:'cuadro-hoja',alfombra:'alfombra-flores'}},
      shell:{color:'menta',pattern:'hojas',sticker:'pegatina-hoja',visible:true}}
  ];
  return {COLORS,BASICS,ACCESSORIES,CROPS,RECIPES,SPECIALS,SKILLS,TRAITS,MISSION_POOL,ACHIEVEMENTS,STAGES,VARIANTS,WISHES,DEMO_NEIGHBORS,
    HOME_SLOTS,DECOR,THEMES,SHELL_COLORS,SHELL_PATTERNS,SHELL_STICKERS,STICKERS,GIFTS,BANNED_WORDS};
});
