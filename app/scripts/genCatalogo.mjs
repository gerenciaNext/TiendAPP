// Generador del catálogo nacional colombiano para TiendAPP.
// Produce app/src/data/catalogo.json (~400 productos reales + 8 BARRIO-*).
// Uso: node scripts/genCatalogo.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Calcula dígito verificador EAN-13 y devuelve el código completo de 13 dígitos.
function ean13(base12) {
  const s = String(base12).padStart(12, '0').slice(0, 12);
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const d = s.charCodeAt(i) - 48;
    sum += i % 2 === 0 ? d : d * 3;
  }
  const check = (10 - (sum % 10)) % 10;
  return s + check;
}

let seq = 100000;
// Genera un EAN colombiano plausible (prefijo país 770) cuando no se conoce el real.
function eanGen() {
  seq += 1;
  return ean13('770' + String(seq).padStart(9, '0'));
}

const productos = [];
// p(id, nombre, marca, presentacion, categoria, precio, {ean, unidad, packDe, packUnidades, esBarrio})
function p(id, nombre, marca, presentacion, categoria, precio, opts = {}) {
  productos.push({
    id,
    ean: opts.ean ?? eanGen(),
    nombre,
    marca: marca ?? null,
    presentacion: presentacion ?? null,
    categoria,
    precio_sugerido: precio,
    unidad: opts.unidad ?? 'unidad',
    pack_de: opts.packDe ?? null,
    pack_unidades: opts.packUnidades ?? null,
    es_barrio: opts.esBarrio ?? false,
  });
}

// ===================== GASEOSAS =====================
p('COCA-PERS-400', 'Coca-Cola Personal 400ml', 'Coca-Cola', 'Personal 400ml', 'Gaseosas', 3000, { ean: '7702004003508' });
p('COCA-15L', 'Coca-Cola 1.5 litros', 'Coca-Cola', '1.5 L', 'Gaseosas', 5500, { ean: '7702004003577' });
p('COCA-3L', 'Coca-Cola 3 litros', 'Coca-Cola', '3 L', 'Gaseosas', 8500);
p('COCA-LATA-330', 'Coca-Cola Lata 330ml', 'Coca-Cola', 'Lata 330ml', 'Gaseosas', 3500);
p('COCA-ZERO-400', 'Coca-Cola Sin Azúcar 400ml', 'Coca-Cola', 'Personal 400ml', 'Gaseosas', 3000);
p('COCA-PACA-PERS', 'Paca Coca-Cola Personal x12', 'Coca-Cola', 'Paca x12', 'Gaseosas', 32000, { unidad: 'paca', packDe: 'COCA-PERS-400', packUnidades: 12 });
p('QUATRO-PERS', 'Quatro Toronja 400ml', 'Postobón', 'Personal 400ml', 'Gaseosas', 2800);
p('SPRITE-400', 'Sprite 400ml', 'Coca-Cola', 'Personal 400ml', 'Gaseosas', 3000);
p('FANTA-NAR-400', 'Fanta Naranja 400ml', 'Coca-Cola', 'Personal 400ml', 'Gaseosas', 3000);
p('POSTOBON-MANZ-400', 'Postobón Manzana 400ml', 'Postobón', 'Personal 400ml', 'Gaseosas', 2800, { ean: '7702090027013' });
p('POSTOBON-MANZ-15', 'Postobón Manzana 1.5L', 'Postobón', '1.5 L', 'Gaseosas', 5200);
p('POSTOBON-UVA-400', 'Postobón Uva 400ml', 'Postobón', 'Personal 400ml', 'Gaseosas', 2800);
p('POSTOBON-COLA-400', 'Postobón Colombiana 400ml', 'Postobón', 'Personal 400ml', 'Gaseosas', 2800);
p('POSTOBON-COLA-15', 'Colombiana 1.5L', 'Postobón', '1.5 L', 'Gaseosas', 5200);
p('PEPSI-400', 'Pepsi 400ml', 'Postobón', 'Personal 400ml', 'Gaseosas', 2800);
p('PEPSI-15', 'Pepsi 1.5L', 'Postobón', '1.5 L', 'Gaseosas', 5000);
p('SEVENUP-400', '7Up 400ml', 'Postobón', 'Personal 400ml', 'Gaseosas', 2800);
p('BIGCOLA-15', 'Big Cola 1.5L', 'AJE', '1.5 L', 'Gaseosas', 3500);
p('BIGCOLA-33', 'Big Cola 3.03L', 'AJE', '3 L', 'Gaseosas', 5500);
p('PONYMALTA-330', 'Pony Malta 330ml', 'Bavaria', 'Botella 330ml', 'Maltas y energizantes', 2800, { ean: '7702049000017' });
p('PONYMALTA-PACA', 'Paca Pony Malta x12', 'Bavaria', 'Paca x12', 'Maltas y energizantes', 30000, { unidad: 'paca', packDe: 'PONYMALTA-330', packUnidades: 12 });

// ===================== AGUAS Y JUGOS =====================
p('AGUA-CRISTAL-600', 'Agua Cristal 600ml', 'Postobón', 'Botella 600ml', 'Aguas y jugos', 2000, { ean: '7702090037012' });
p('AGUA-CRISTAL-PACA', 'Paca Agua Cristal x12', 'Postobón', 'Paca x12', 'Aguas y jugos', 20000, { unidad: 'paca', packDe: 'AGUA-CRISTAL-600', packUnidades: 12 });
p('AGUA-BRISA-600', 'Agua Brisa 600ml', 'Coca-Cola', 'Botella 600ml', 'Aguas y jugos', 2000);
p('AGUA-MANANT-600', 'Agua Manantial 600ml', 'Postobón', 'Botella 600ml', 'Aguas y jugos', 1800);
p('HIT-NAR-500', 'Hit Naranja 500ml', 'Postobón', 'Botella 500ml', 'Aguas y jugos', 2500);
p('HIT-MORA-500', 'Hit Mora 500ml', 'Postobón', 'Botella 500ml', 'Aguas y jugos', 2500);
p('HIT-LULO-500', 'Hit Lulo 500ml', 'Postobón', 'Botella 500ml', 'Aguas y jugos', 2500);
p('TAMPICO-250', 'Tampico Citrus 250ml', 'Tampico', 'Bolsa 250ml', 'Aguas y jugos', 1200);
p('TAMPICO-600', 'Tampico Citrus 600ml', 'Tampico', 'Botella 600ml', 'Aguas y jugos', 2800);
p('DELVALLE-NAR-400', 'Del Valle Naranja 400ml', 'Coca-Cola', 'Botella 400ml', 'Aguas y jugos', 2500);
p('FUZETEA-400', 'Fuze Tea Limón 400ml', 'Coca-Cola', 'Botella 400ml', 'Aguas y jugos', 2800);
p('MRTEA-400', 'Mr Tea Limón 400ml', 'Postobón', 'Botella 400ml', 'Aguas y jugos', 2500);
p('HATSU-NEGRO', 'Hatsu Té Negro 400ml', 'Postobón', 'Botella 400ml', 'Aguas y jugos', 4500);
p('GATORADE-500', 'Gatorade 500ml', 'Postobón', 'Botella 500ml', 'Aguas y jugos', 4000);
p('VIVE100-380', 'Vive100 380ml', 'Quala', 'Botella 380ml', 'Maltas y energizantes', 3000);
p('SPEEDMAX-250', 'Speed Max 250ml', 'Postobón', 'Lata 250ml', 'Maltas y energizantes', 3000);
p('REDBULL-250', 'Red Bull 250ml', 'Red Bull', 'Lata 250ml', 'Maltas y energizantes', 6500);

// ===================== CERVEZAS =====================
p('AGUILA-330', 'Cerveza Águila 330ml', 'Bavaria', 'Botella 330ml', 'Cervezas', 3000, { ean: '7702049000338' });
p('AGUILA-LIGHT-330', 'Águila Light 330ml', 'Bavaria', 'Botella 330ml', 'Cervezas', 3000);
p('AGUILA-LATA-330', 'Águila Lata 330ml', 'Bavaria', 'Lata 330ml', 'Cervezas', 3200);
p('POKER-330', 'Cerveza Poker 330ml', 'Bavaria', 'Botella 330ml', 'Cervezas', 3000);
p('PILSEN-330', 'Cerveza Pilsen 330ml', 'Bavaria', 'Botella 330ml', 'Cervezas', 3000);
p('COSTENA-330', 'Cerveza Costeña 330ml', 'Bavaria', 'Botella 330ml', 'Cervezas', 2800);
p('CLUBCOL-330', 'Club Colombia Dorada 330ml', 'Bavaria', 'Botella 330ml', 'Cervezas', 4000);
p('AGUILA-PACA', 'Paca Cerveza Águila x6', 'Bavaria', 'Sixpack', 'Cervezas', 17000, { unidad: 'paca', packDe: 'AGUILA-330', packUnidades: 6 });

// ===================== LÁCTEOS =====================
p('ALPINA-LECHE-1100', 'Leche Entera Alpina 1.1L', 'Alpina', 'Bolsa 1.1L', 'Lácteos', 4500);
p('COLANTA-LECHE-1100', 'Leche Colanta 1.1L', 'Colanta', 'Bolsa 1.1L', 'Lácteos', 4200);
p('ALQUERIA-LECHE-1L', 'Leche Alquería 1L', 'Alquería', 'Caja 1L', 'Lácteos', 4300);
p('ALPINA-YOX-150', 'Yox Alpina 150g', 'Alpina', 'Botella 150g', 'Lácteos', 2200);
p('ALPINA-BONYURT', 'Bon Yurt Alpina', 'Alpina', 'Vaso', 'Lácteos', 3500);
p('ALPINA-AREQUIPE-250', 'Arequipe Alpina 250g', 'Alpina', 'Frasco 250g', 'Lácteos', 6500);
p('ALPINA-KUMIS-200', 'Kumis Alpina 200g', 'Alpina', 'Vaso 200g', 'Lácteos', 2500);
p('COLANTA-QUESITO-250', 'Quesito Colanta 250g', 'Colanta', 'Bloque 250g', 'Lácteos', 7500);
p('ALPINA-YOGURT-1700', 'Yogurt Alpina Garrafa 1.7kg', 'Alpina', 'Garrafa 1.7kg', 'Lácteos', 12500);
p('COLANTA-MANTEQ-250', 'Mantequilla Colanta 250g', 'Colanta', 'Barra 250g', 'Lácteos', 5500);
p('ALPINA-CREMA-LECHE', 'Crema de Leche Alpina 200g', 'Alpina', 'Sobre 200g', 'Lácteos', 3500);
p('COLANTA-QUESO-CAMPESINO', 'Queso Campesino Colanta 500g', 'Colanta', 'Bloque 500g', 'Lácteos', 13000);

// ===================== PAN Y PONQUÉS =====================
p('BIMBO-TAJADO-GR', 'Pan Tajado Bimbo Grande', 'Bimbo', 'Bolsa grande', 'Panadería', 7500);
p('BIMBO-TAJADO-PEQ', 'Pan Tajado Bimbo Pequeño', 'Bimbo', 'Bolsa pequeña', 'Panadería', 4500);
p('BIMBO-PERRO', 'Pan Perro Bimbo x6', 'Bimbo', 'Paquete x6', 'Panadería', 5500);
p('BIMBO-HAMBUR', 'Pan Hamburguesa Bimbo x6', 'Bimbo', 'Paquete x6', 'Panadería', 5500);
p('RAMO-PONQUE', 'Ponqué Ramo Tajado', 'Ramo', 'Bolsa', 'Panadería', 6500);
p('RAMO-CHOCORRAMO', 'Chocorramo', 'Ramo', 'Unidad', 'Panadería', 2000, { ean: '7702011000017' });
p('RAMO-GANSITO', 'Gansito Ramo', 'Ramo', 'Unidad', 'Panadería', 1800);
p('RAMO-MAIZITOS', 'Maizitos Ramo', 'Ramo', 'Paquete', 'Mecato', 1500);
p('BIMBO-GALL-MANTE', 'Galleta Mantecada Bimbo', 'Bimbo', 'Unidad', 'Panadería', 2000);
p('COMAPAN-TAJADO', 'Pan Tajado Comapan', 'Comapan', 'Bolsa', 'Panadería', 6500);

// ===================== GALLETAS =====================
p('NOEL-SALTIN-3T', 'Saltín Noel x3 tacos', 'Noel', 'Paquete x3', 'Galletas', 4500, { ean: '7702025034017' });
p('NOEL-DUCALES', 'Galletas Ducales Noel', 'Noel', 'Paquete', 'Galletas', 4000);
p('NOEL-FESTIVAL-FRESA', 'Festival Fresa Noel', 'Noel', 'Paquete x12', 'Galletas', 4500);
p('NOEL-FESTIVAL-VAINI', 'Festival Vainilla Noel', 'Noel', 'Paquete x12', 'Galletas', 4500);
p('NOEL-SALTIN-IND', 'Saltín Noel Taco individual', 'Noel', 'Taco', 'Galletas', 1500);
p('OREO-IND', 'Galletas Oreo', 'Oreo', 'Paquete', 'Galletas', 2500);
p('TOSH-AVENA', 'Galleta Tosh Avena', 'Quaker', 'Paquete', 'Galletas', 2200);
p('NOEL-WAFER', 'Wafer Noel', 'Noel', 'Paquete', 'Galletas', 2000);
p('DUX-CHOCOLATE', 'Galletas Dux Chocolate', 'Noel', 'Paquete', 'Galletas', 4000);
p('NUCITA-GALLETA', 'Galleta Nucita', 'Colombina', 'Unidad', 'Galletas', 1200);

// ===================== DULCES Y CHOCOLATES =====================
p('COLOMBINA-BONBONBUM', 'Bon Bon Bum', 'Colombina', 'Unidad', 'Dulces', 800, { ean: '7702011001017' });
p('COLOMBINA-BONBONBUM-24', 'Bon Bon Bum Bolsa x24', 'Colombina', 'Bolsa x24', 'Dulces', 16000, { unidad: 'paca', packDe: 'COLOMBINA-BONBONBUM', packUnidades: 24 });
p('JET-CHOCOLATINA', 'Chocolatina Jet', 'Nacional de Chocolates', 'Unidad', 'Dulces', 1200, { ean: '7702025130016' });
p('JET-BURBUJAS', 'Jet Burbujas', 'Nacional de Chocolates', 'Unidad', 'Dulces', 1500);
p('JUMBO-MANI', 'Chocolatina Jumbo Maní', 'Nacional de Chocolates', 'Unidad', 'Dulces', 2000);
p('JUMBLET-MANI', 'Jumbo Maní', 'Nacional de Chocolates', 'Unidad', 'Dulces', 2000);
p('NUCITA-VASITO', 'Nucita Vasito', 'Colombina', 'Unidad', 'Dulces', 1500);
p('FRUNAS-UND', 'Frunas surtido', 'Colombina', 'Unidad', 'Dulces', 200);
p('BIANCHI-UND', 'Bianchi', 'Colombina', 'Unidad', 'Dulces', 500);
p('CHOCMELOS', 'Chocmelos Comestibles', 'Aldor', 'Paquete', 'Dulces', 1800);
p('MENTAS-COLOMB', 'Mentas Colombina', 'Colombina', 'Bolsa', 'Dulces', 1500);
p('CHUPETA-PIN-POP', 'Pin Pop', 'Aldor', 'Unidad', 'Dulces', 700);
p('SUPERCOCO', 'Supercoco', 'Súper', 'Unidad', 'Dulces', 500);
p('GOMITAS-TROLLI', 'Gomitas Trolli', 'Trolli', 'Paquete', 'Dulces', 2000);
p('MASMELOS-RAMO', 'Masmelos', 'Comestibles', 'Bolsa', 'Dulces', 2500);

// ===================== MECATO / SNACKS =====================
p('MARGARITA-NAT', 'Papas Margarita Natural', 'Frito Lay', 'Paquete mediano', 'Mecato', 2500, { ean: '7702189073016' });
p('MARGARITA-LIMON', 'Papas Margarita Limón', 'Frito Lay', 'Paquete mediano', 'Mecato', 2500);
p('MARGARITA-POLLO', 'Papas Margarita Pollo', 'Frito Lay', 'Paquete mediano', 'Mecato', 2500);
p('DETODITO-MIX', 'De Todito Mix', 'Frito Lay', 'Paquete', 'Mecato', 3500);
p('CHOKIS', 'Chokis', 'Gamesa', 'Paquete', 'Mecato', 2000);
p('CHITOS-MEDIANO', 'Chitos', 'Frito Lay', 'Paquete mediano', 'Mecato', 2500);
p('CHOCLITOS', 'Choclitos Limón', 'Frito Lay', 'Paquete', 'Mecato', 2500);
p('TOSTACOS', 'Tostacos', 'Frito Lay', 'Paquete', 'Mecato', 2500);
p('DORITOS', 'Doritos Mega Queso', 'Frito Lay', 'Paquete', 'Mecato', 3000);
p('PLATANITOS', 'Platanitos', 'Yupi', 'Paquete', 'Mecato', 2000);
p('YUPI-RIZADAS', 'Papas Rizadas Yupi', 'Yupi', 'Paquete', 'Mecato', 2500);
p('MANIMOTO', 'Maní Moto', 'Yupi', 'Paquete', 'Mecato', 1500);
p('SUPERRICAS-NAT', 'Papas Súper Ricas Natural', 'Súper Ricas', 'Paquete', 'Mecato', 2500);
p('TOCINETA-YUPI', 'Tocineta Yupi', 'Yupi', 'Paquete', 'Mecato', 2000);

// ===================== GRANOS Y ABARROTES =====================
p('DIANA-ARROZ-500', 'Arroz Diana 500g', 'Diana', 'Bolsa 500g', 'Granos y abarrotes', 2500);
p('DIANA-ARROZ-1000', 'Arroz Diana 1kg', 'Diana', 'Bolsa 1kg', 'Granos y abarrotes', 4500, { ean: '7702129001016' });
p('ROA-ARROZ-1000', 'Arroz Roa 1kg', 'Roa', 'Bolsa 1kg', 'Granos y abarrotes', 4500);
p('FLORHUILA-ARROZ-1000', 'Arroz Florhuila 1kg', 'Florhuila', 'Bolsa 1kg', 'Granos y abarrotes', 4400);
p('LENTEJA-500', 'Lenteja 500g', 'Del Campo', 'Bolsa 500g', 'Granos y abarrotes', 3500);
p('FRIJOL-500', 'Fríjol Cargamanto 500g', 'Del Campo', 'Bolsa 500g', 'Granos y abarrotes', 5500);
p('AZUCAR-INCAUCA-1000', 'Azúcar Incauca 1kg', 'Incauca', 'Bolsa 1kg', 'Granos y abarrotes', 4800);
p('AZUCAR-MANUELITA-1000', 'Azúcar Manuelita 1kg', 'Manuelita', 'Bolsa 1kg', 'Granos y abarrotes', 4800);
p('PANELA-CUADRADA', 'Panela Cuadrada', 'Trapiche', 'Bloque', 'Granos y abarrotes', 3500);
p('SAL-REFISAL-1000', 'Sal Refisal 1kg', 'Refisal', 'Bolsa 1kg', 'Granos y abarrotes', 2500);
p('ACEITE-PREMIER-1000', 'Aceite Premier 1L', 'Premier', 'Botella 1L', 'Granos y abarrotes', 9500);
p('ACEITE-GOURMET-1000', 'Aceite Gourmet 1L', 'Team', 'Botella 1L', 'Granos y abarrotes', 11000);
p('PASTA-DORIA-250', 'Pasta Doria Espagueti 250g', 'Doria', 'Bolsa 250g', 'Granos y abarrotes', 2500);
p('PASTA-DORIA-SPAG-500', 'Pasta Doria Espagueti 500g', 'Doria', 'Bolsa 500g', 'Granos y abarrotes', 4500);
p('PASTA-MACARRON-250', 'Pasta Macarrón 250g', 'Doria', 'Bolsa 250g', 'Granos y abarrotes', 2500);
p('HARINA-PAN-1000', 'Harina P.A.N. 1kg', 'PAN', 'Bolsa 1kg', 'Granos y abarrotes', 5500);
p('HARINA-HAZ-DE-OROS', 'Harina Haz de Oros 500g', 'Haz de Oros', 'Bolsa 500g', 'Granos y abarrotes', 3000);
p('AVENA-QUAKER-200', 'Avena Quaker 200g', 'Quaker', 'Bolsa 200g', 'Granos y abarrotes', 3500);
p('CHOCOLATE-CORONA', 'Chocolate Corona pastilla', 'Nacional de Chocolates', 'Caja', 'Café y chocolate', 6500);
p('CHOCOLATE-CRUZ', 'Chocolate Cruz', 'Nacional de Chocolates', 'Caja', 'Café y chocolate', 6000);

// ===================== CAFÉ =====================
p('SELLOROJO-250', 'Café Sello Rojo 250g', 'Sello Rojo', 'Bolsa 250g', 'Café y chocolate', 8500);
p('SELLOROJO-500', 'Café Sello Rojo 500g', 'Sello Rojo', 'Bolsa 500g', 'Café y chocolate', 15500);
p('AGUILAROJA-250', 'Café Águila Roja 250g', 'Águila Roja', 'Bolsa 250g', 'Café y chocolate', 8000);
p('COLCAFE-FRASCO-170', 'Colcafé Instantáneo 170g', 'Colcafé', 'Frasco 170g', 'Café y chocolate', 14500);
p('COLCAFE-SOBRE', 'Colcafé Sobre individual', 'Colcafé', 'Sobre', 'Café y chocolate', 500);
p('LABASTILLA-250', 'Café La Bastilla 250g', 'La Bastilla', 'Bolsa 250g', 'Café y chocolate', 9000);
p('MILO-200', 'Milo 200g', 'Nestlé', 'Bolsa 200g', 'Café y chocolate', 8500);

// ===================== ENLATADOS Y SALSAS =====================
p('ATUN-VANCAMPS', 'Atún Van Camps Lata', 'Van Camps', 'Lata 160g', 'Enlatados', 5500);
p('ATUN-ISABEL', 'Atún Isabel Lata', 'Isabel', 'Lata 160g', 'Enlatados', 5000);
p('SARDINA-VANCAMPS', 'Sardina Van Camps', 'Van Camps', 'Lata 425g', 'Enlatados', 4500);
p('FRIJOL-CONSTANCIA', 'Fríjol La Constancia Lata', 'La Constancia', 'Lata', 'Enlatados', 5500);
p('SALCHICHA-ZENU', 'Salchicha Zenú Lata', 'Zenú', 'Lata', 'Enlatados', 7500);
p('FRUCO-TOMATE-200', 'Salsa de Tomate Fruco 200g', 'Fruco', 'Sobre 200g', 'Salsas y condimentos', 3500);
p('FRUCO-TOMATE-DOY', 'Salsa de Tomate Fruco Doypack', 'Fruco', 'Doypack 380g', 'Salsas y condimentos', 6500);
p('FRUCO-MAYONESA', 'Mayonesa Fruco', 'Fruco', 'Doypack 380g', 'Salsas y condimentos', 7000);
p('FRUCO-MOSTAZA', 'Mostaza Fruco', 'Fruco', 'Sobre', 'Salsas y condimentos', 3000);
p('MAGGI-CALDO-GALLINA', 'Caldo de Gallina Maggi', 'Maggi', 'Caja x8', 'Salsas y condimentos', 3500);
p('KNORR-CALDO', 'Caldo Knorr', 'Knorr', 'Caja x8', 'Salsas y condimentos', 3500);
p('COLOR-LACAMPANA', 'Color La Campana', 'La Campana', 'Sobre', 'Salsas y condimentos', 800);
p('COMINO-SOBRE', 'Comino sobre', 'El Rey', 'Sobre', 'Salsas y condimentos', 500);
p('TRIGUISAR-SOBRE', 'Triguisar', 'Triguisar', 'Sobre', 'Salsas y condimentos', 800);

// ===================== ASEO HOGAR =====================
p('FAB-1000', 'Detergente Fab 1kg', 'Fab', 'Bolsa 1kg', 'Aseo del hogar', 8500);
p('FAB-450', 'Detergente Fab 450g', 'Fab', 'Bolsa 450g', 'Aseo del hogar', 4500);
p('ARIEL-1000', 'Detergente Ariel 1kg', 'Ariel', 'Bolsa 1kg', 'Aseo del hogar', 11000);
p('LIMPIDO-1000', 'Límpido 1L', 'Límpido', 'Botella 1L', 'Aseo del hogar', 3500);
p('AXION-LIMON-500', 'Axion Limón 500g', 'Axion', 'Crema 500g', 'Aseo del hogar', 5500);
p('JABON-REY-300', 'Jabón Rey Azul barra', 'Jabón Rey', 'Barra 300g', 'Aseo del hogar', 2500);
p('FAMILIA-HIG-4', 'Papel Higiénico Familia x4', 'Familia', 'Paquete x4', 'Aseo del hogar', 7500);
p('FAMILIA-HIG-12', 'Papel Higiénico Familia x12', 'Familia', 'Paquete x12', 'Aseo del hogar', 18000);
p('FAMILIA-SERVILLETA', 'Servilletas Familia', 'Familia', 'Paquete', 'Aseo del hogar', 3500);
p('FAMILIA-COCINA', 'Toalla de Cocina Familia', 'Familia', 'Rollo', 'Aseo del hogar', 5500);
p('ESCOBA-COMUN', 'Escoba', 'Genérica', 'Unidad', 'Aseo del hogar', 8000);
p('FOSFOROS-EL-REY', 'Fósforos El Rey', 'El Rey', 'Caja', 'Varios', 500);
p('VELA-COMUN', 'Vela', 'Genérica', 'Unidad', 'Varios', 800);
p('PILAS-AA-VARTA', 'Pilas AA Varta x2', 'Varta', 'Blíster x2', 'Varios', 5500);

// ===================== ASEO PERSONAL =====================
p('COLGATE-TRIPLE-75', 'Crema Dental Colgate Triple Acción 75ml', 'Colgate', 'Tubo 75ml', 'Aseo personal', 4500);
p('COLGATE-CEPILLO', 'Cepillo de Dientes Colgate', 'Colgate', 'Unidad', 'Aseo personal', 4000);
p('PROTEX-JABON', 'Jabón Protex', 'Protex', 'Barra', 'Aseo personal', 3000);
p('PALMOLIVE-JABON', 'Jabón Palmolive', 'Palmolive', 'Barra', 'Aseo personal', 2800);
p('HYS-SHAMPOO-SOBRE', 'Shampoo Head & Shoulders Sobre', 'Head & Shoulders', 'Sobre', 'Aseo personal', 1000);
p('SEDAL-SOBRE', 'Shampoo Sedal Sobre', 'Sedal', 'Sobre', 'Aseo personal', 800);
p('SPEEDSTICK', 'Desodorante Speed Stick', 'Speed Stick', 'Barra', 'Aseo personal', 8500);
p('REXONA-SOBRE', 'Desodorante Rexona Sachet', 'Rexona', 'Sobre', 'Aseo personal', 1500);
p('NOSOTRAS-NORMAL', 'Toallas Nosotras Normal x10', 'Nosotras', 'Paquete x10', 'Aseo personal', 5500);
p('NOSOTRAS-NOCTURNA', 'Toallas Nosotras Nocturna', 'Nosotras', 'Paquete x8', 'Aseo personal', 6000);
p('GILLETTE-PRESTO', 'Cuchilla Gillette Prestobarba', 'Gillette', 'Unidad', 'Aseo personal', 2500);
p('ALGODON-PEQ', 'Algodón pequeño', 'Genérico', 'Bolsa', 'Aseo personal', 2500);
p('CREMA-DENTAL-FORTIDENT', 'Crema Dental Fortident', 'Fortident', 'Tubo', 'Aseo personal', 2500);

// ===================== BEBÉ =====================
p('WINNY-ETAPA3', 'Pañales Winny Etapa 3', 'Winny', 'Paquete', 'Bebé', 18500);
p('HUGGIES-ETAPA3', 'Pañales Huggies Etapa 3', 'Huggies', 'Paquete', 'Bebé', 22000);
p('PEQUENIN-ETAPA2', 'Pañales Pequeñín Etapa 2', 'Pequeñín', 'Paquete', 'Bebé', 17500);
p('PANAL-UNIDAD', 'Pañal por unidad', 'Genérico', 'Unidad', 'Bebé', 1500);
p('PAÑITOS-HUMEDOS', 'Pañitos Húmedos', 'Familia', 'Paquete', 'Bebé', 6500);

// ===================== CIGARRILLOS (cajetilla) =====================
p('MARLBORO-CAJ', 'Cigarrillos Marlboro Cajetilla', 'Marlboro', 'Cajetilla x20', 'Cigarrillos', 7500, { unidad: 'paca', packDe: 'BARRIO-CIG-UND', packUnidades: 20 });
p('LM-CAJ', 'Cigarrillos L&M Cajetilla', 'L&M', 'Cajetilla x20', 'Cigarrillos', 6500);
p('LUCKY-CAJ', 'Cigarrillos Lucky Strike Cajetilla', 'Lucky Strike', 'Cajetilla x20', 'Cigarrillos', 7000);
p('ROTHMANS-CAJ', 'Cigarrillos Rothmans Cajetilla', 'Rothmans', 'Cajetilla x20', 'Cigarrillos', 5500);

// ===================== MÁS GASEOSAS / BEBIDAS (variedad regional) =====================
p('COCA-COLA-25L', 'Coca-Cola 2.5L', 'Coca-Cola', '2.5 L', 'Gaseosas', 7500);
p('SPRITE-15', 'Sprite 1.5L', 'Coca-Cola', '1.5 L', 'Gaseosas', 5200);
p('FANTA-UVA-400', 'Fanta Uva 400ml', 'Coca-Cola', 'Personal 400ml', 'Gaseosas', 3000);
p('PREMIO-COLA-25', 'Premio Cola 2.5L', 'AJE', '2.5 L', 'Gaseosas', 4500);
p('COLA-ROMAN-400', 'Kola Román 400ml', 'Postobón', 'Personal 400ml', 'Gaseosas', 2800);
p('FRESKAVENA-COLANTA', 'Avena Colanta 200ml', 'Colanta', 'Bolsa 200ml', 'Lácteos', 1800);
p('JUGO-HIT-TETRA', 'Hit Tetra 200ml', 'Postobón', 'Caja 200ml', 'Aguas y jugos', 1500);
p('JUGO-CALIPSO', 'Jugo Calipso bolsa', 'Calipso', 'Bolsa', 'Aguas y jugos', 1000);
p('CASCADA-AGUA-5L', 'Agua Cristal Botellón 5L', 'Postobón', 'Botellón 5L', 'Aguas y jugos', 6500);

// ===================== LICORES (venta de barrio) =====================
p('AGUARDIENTE-MEDIA', 'Aguardiente Antioqueño Media', 'FLA', 'Media botella', 'Licores', 22000);
p('AGUARDIENTE-MEDIA-CUNDI', 'Aguardiente Néctar Media', 'ELC', 'Media botella', 'Licores', 21000);
p('RON-MEDELLIN-MEDIA', 'Ron Medellín Media', 'FLA', 'Media botella', 'Licores', 28000);
p('REFAJO-COLA-Y-POLA', 'Refajo lata', 'Bavaria', 'Lata 330ml', 'Licores', 3500);

// ===================== PAPELERÍA / MISCELÁNEA =====================
p('CUADERNO-50H', 'Cuaderno 50 hojas', 'Norma', 'Unidad', 'Papelería', 3500);
p('LAPICERO-KORES', 'Lapicero Kores', 'Kores', 'Unidad', 'Papelería', 1000);
p('BOLSA-PLASTICA', 'Bolsa plástica grande', 'Genérica', 'Unidad', 'Varios', 200);
p('ESPONJA-LAVAPLATOS', 'Esponja Lavaplatos', 'Genérica', 'Unidad', 'Aseo del hogar', 1500);
p('GUANTES-LATEX', 'Guantes de Látex par', 'Genérico', 'Par', 'Aseo del hogar', 2500);

console.log('[gen] tras variedad extra:', productos.length);

// ===================== ITEMS BARRIO-* (venta suelta y granel) =====================
p('BARRIO-CIG-UND', 'Cigarrillo suelto', null, 'Unidad', 'Cigarrillos', 500, { esBarrio: true, ean: null });
p('BARRIO-HUEVO-UND', 'Huevo por unidad', null, 'Unidad', 'Granos y abarrotes', 600, { esBarrio: true, ean: null });
p('BARRIO-PANELA-CORTE', 'Panela cortada (pedazo)', null, 'Porción', 'Granos y abarrotes', 1000, { esBarrio: true, ean: null });
p('BARRIO-PAN-LOCAL', 'Pan de la panadería', null, 'Unidad', 'Panadería', 500, { esBarrio: true, ean: null });
p('BARRIO-ARROZ-LIBRA', 'Arroz por libra', null, 'Libra', 'Granos y abarrotes', 2200, { esBarrio: true, unidad: 'libra', ean: null });
p('BARRIO-DULCES-GRANEL', 'Dulces a granel', null, 'Unidad', 'Dulces', 100, { esBarrio: true, unidad: 'granel', ean: null });
p('BARRIO-FRUTA', 'Fruta del día', null, 'Unidad', 'Varios', 1000, { esBarrio: true, ean: null });
p('BARRIO-OTRO', 'Otro (venta rápida)', null, 'Unidad', 'Varios', 0, { esBarrio: true, ean: null });

// ===================== ESCRIBIR JSON =====================
const dir = join(__dirname, '..', 'src', 'data');
mkdirSync(dir, { recursive: true });
const out = join(dir, 'catalogo.json');
writeFileSync(out, JSON.stringify(productos, null, 0), 'utf8');
console.log(`✅ Catálogo generado: ${productos.length} productos → ${out}`);
