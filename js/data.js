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
    {id:'deseo',tag:'wish',name:'Cumple un deseo',target:1,reward:20}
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
    ['nivel-10','Ya es mayor','Llega al nivel 10.','level',10]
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
  const DEMO_NEIGHBORS = [
    {id:'demo-luna',nickname:'Luna',petName:'Mochi',color:'rosa',stage:'joven',variant:'expresion',level:7,accessory:'lazo',mood:'Contenta',visits:12},
    {id:'demo-bruno',nickname:'Bruno',petName:'Turrón',color:'sol',stage:'nino',variant:'clasica',level:4,accessory:'gorra',mood:'Juguetón',visits:5},
    {id:'demo-kira',nickname:'Kira',petName:'Nube',color:'cielo',stage:'adulto',variant:'reflejos',level:11,accessory:'gafas',mood:'Tranquila',visits:23},
    {id:'demo-teo',nickname:'Teo',petName:'Pistacho',color:'menta',stage:'bebe',variant:'cuidado',level:2,accessory:'flor',mood:'Dormilón',visits:3}
  ];
  return {COLORS,BASICS,ACCESSORIES,CROPS,RECIPES,SPECIALS,SKILLS,TRAITS,MISSION_POOL,ACHIEVEMENTS,STAGES,VARIANTS,WISHES,DEMO_NEIGHBORS};
});
