
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

// Database connection
const dbPath = path.join(__dirname, "plants.db");
const db = new Database(dbPath);

db.pragma("foreign_keys = ON");
db.pragma("journal_mode = WAL");

console.log("================================");
console.log("DATABASE FILE:", dbPath);
console.log("================================");

// Create tables
db.exec(`
CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price INTEGER NOT NULL,
    old_price INTEGER,
    size TEXT,
    description TEXT,
    image TEXT,
    featured INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_name TEXT NOT NULL,
    email TEXT NOT NULL,
    address TEXT NOT NULL,
    total INTEGER NOT NULL,
    status TEXT DEFAULT 'Pending',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    product_name TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    unit_price INTEGER NOT NULL,
    FOREIGN KEY(order_id) REFERENCES orders(id),
    FOREIGN KEY(product_id) REFERENCES products(id)
);
`);

// 25 Plants
const plants = [
["Mini Lemon Cypress","Easy houseplants",1750,1990,"Small","A beautiful compact evergreen plant.","https://succulentsbox.com/cdn/shop/files/Cypress_Lemon6_1200x.png?v=1765867542",1],
["Bromeliad Pineapple","Air-purifying",2890,null,"Tabletop","A tropical statement plant for your home.","https://i5.walmartimages.com/seo/Wild-Interiors-14-Tall-Pineapple-Bromeliad-Live-Plant-in-5-Decorative-Ceramic-Pot-House-Plant_5457a6a1-a528-45ae-8237-63fb092eecf0.6e2ea0913bed784fb67a2a6cb87d88d0.jpeg",1],
["Bamboo Palm","Pet friendly",2760,3200,"Large","A graceful palm with tropical leaves.","https://foliage-factory.com/cdn/shop/files/chamaedorea-seifrizii-02.webp?v=1776359355&width=1680",1],
["Peace Lily","Easy houseplants",3100,3500,"Tabletop","Elegant green leaves and beautiful white flowers.","https://images.contentstack.io/v3/assets/bltcedd8dbd5891265b/blt669a54646842a079/67f5685322f0b36d9534c261/sympathy-plants-peace-lily-floor.jpg?auto=webp&q=70&width=750",1],
["Money Plant","Hanging plants",1450,null,"Small","A trailing plant for shelves and corners.","https://greensouq.ae/cdn/shop/files/epipremnum-aureum-or-money-plant-krm-almal-8312454.jpg?v=1774455741&width=800",1],
["Pink Bromeliad","Shade houseplants",4250,4700,"Large","A colourful tropical plant.","https://cdn.worldofflowers.eu/imgproxy/in62loBJc47DrQ8HpOlTTz7POIaObwAiy41ec_7IGwM/rs%3Aauto%3A500%3A500%3A0%3A1/g%3Asm/bg%3Afff/plain/media/productphotos/3809.jpg",1],
["Rubber Plant","Easy houseplants",3950,null,"Large","Glossy leaves for a bright interior.","https://www.planten247.nl/cdn/shop/files/thumbnail_2000_54b833fb-58c2-4035-a12c-bf7d0abec0f0_798x798.jpg?v=1778668980",0],
["Fern Basket","Hanging plants",2250,null,"Tabletop","A leafy plant for a hanging basket.","https://carbethplants.co.uk/cdn/shop/files/71WpvRyIWLL.jpg?v=1753777748&width=1200",0],
["Monstera Deliciosa","Easy houseplants",4500,4900,"Large","A tropical plant with iconic split leaves.","https://a.allegroimg.com/original/11c35c/c2b7bad547858a5c287203ddf815/BIG-Monstera-deliciosa-NAJWIEKSZE-LISCIE-gigant-DZIURAWA-ciemno-zielona",1],
["Fiddle Leaf Fig","Easy houseplants",5200,5800,"Large","A statement indoor tree with broad leaves.","https://promisesupply.ca/cdn/shop/files/DYN-LyrataStd_7b8a8ac9-7aeb-4d6d-9f8d-aa778d33587d.jpg?v=1769615971&width=1445",1],
["Snake Plant","Easy houseplants",2500,null,"Tabletop","An elegant upright plant for modern rooms.","https://cdn.shopify.com/s/files/1/0062/8532/8445/products/SNK-LAU1-delilah-white.jpg?v=1626815226",1],
["Bird of Paradise","Shade houseplants",6500,7200,"Large","A dramatic tropical plant with large leaves.","https://d3gkbidvk2xej.cloudfront.net/library/bird_of_paradise_8bb82600a9.jpg?fit=crop&fm=jpeg&h=1700&w=1360",1],
["ZZ Plant","Easy houseplants",3200,null,"Tabletop","A low-maintenance plant with glossy leaves.","https://plantdrop.com.au/cdn/shop/files/pd17-410-zanzibar-gem-zamioculcas-zamiifolia.png?v=1781703531",0],
["Areca Palm","Pet friendly",3900,4300,"Large","A beautiful palm for a fresh indoor look.","https://www.homebase.co.uk/en-uk/assets/bWFzdGVyfGltYWdlc3wzMzE2MDV8aW1hZ2UvanBlZ3xoMGMvaGI1Lzk2OTczMjk4MDczOTAvMDY3MzY4NV8xLmpwZ3w4NWQ5Y2MzMmNiYzM4MWI2Y2FhOWRkOTYxZTExNzNlYjllNjc4OGNkYmQ4MTA2ZTQ0N2FmNWFjMGFhMWY1OGEz/0673685-1.jpg",1],
["Calathea Orbifolia","Shade houseplants",3600,null,"Tabletop","Decorative round leaves with silver-green patterns.","https://www.plantsforallseasons.co.uk/cdn/shop/files/55_-_70cm_Calathea_Orbifolia_Prayer_Plant_17cm_pot.webp?v=1760046967",0],
["Philodendron","Hanging plants",2100,null,"Small","A graceful leafy plant for hanging displays.","https://www.cocolate.jp/pic-labo/K1118-1881-P1022641.jpg",0],
["Golden Pothos","Hanging plants",1850,2100,"Small","A trailing plant with golden-green leaves.","https://www.ikea.com/us/en/images/products/epipremnum-hanging-plant-assorted-species-plants-golden-pothos__1473773_pe997851_s5.jpg?f=xl",1],
["Pink Aglaonema","Shade houseplants",3300,null,"Tabletop","A colourful plant with pink and green leaves.","https://www.rootsandtrunk.com/cdn/shop/files/Aglaonema.png?v=1769353031&width=3840",0],
["Anthurium","Easy houseplants",3750,4100,"Tabletop","A beautiful flowering indoor plant.","https://bilder.obi-italia.it/b7569ce5-ff67-4505-bc3b-a58a58b5fdbc/prZZK/image.jpeg",1],
["Dracaena Marginata","Easy houseplants",4200,null,"Large","A tall decorative plant with narrow leaves.","https://cdn.webshopapp.com/shops/29478/files/478968618/1500x1500x2/dracaena-marginata.jpg",0],
["Jade Plant","Easy houseplants",1600,null,"Small","A charming succulent with thick green leaves.","https://i.etsystatic.com/64223455/r/il/5e12de/8147894725/il_1080xN.8147894725_17jt.jpg",0],
["Aloe Vera","Easy houseplants",1350,null,"Small","A popular succulent for sunny spaces.","https://media.adeo.com/mkp/51cf239315e1e1ad80a0e5668ea1c7c0/media.jpg",0],
["String of Pearls","Hanging plants",1950,null,"Small","A unique trailing succulent.","https://growtropicals.com/cdn/shop/products/senecio-rowleyanus-string-of-pearls-plants-growtropicals-495541.jpg?v=1659619388",0],
["Boston Fern","Hanging plants",2450,2750,"Tabletop","A lush fern with soft green fronds.","https://www.planetahuerto.es/cdn/shop/files/e955c402fede4e2fbb52d61ab20366fc.jpg?v=1769974417",1],
["Croton","Shade houseplants",2850,null,"Tabletop","A colourful foliage plant for bright interiors.","https://eureka-farms.com/cdn/shop/files/05_CROTON_PETRA_01.jpg?v=1782272467&width=1500",0]
];

// Insert or update products
const findProduct = db.prepare(
    "SELECT id FROM products WHERE name = ?"
);

const insertProduct = db.prepare(`
    INSERT INTO products
    (name,category,price,old_price,size,description,image,featured)
    VALUES (?,?,?,?,?,?,?,?)
`);

const updateProduct = db.prepare(`
    UPDATE products SET
    category=?,price=?,old_price=?,size=?,
    description=?,image=?,featured=?
    WHERE name=?
`);

const syncPlants = db.transaction(() => {
    for (const p of plants) {
        const existing = findProduct.get(p[0]);

        if (existing) {
            updateProduct.run(
                p[1],p[2],p[3],p[4],p[5],p[6],p[7],p[0]
            );
        } else {
            insertProduct.run(...p);
        }
    }
});

syncPlants();

// Database verification
const productCount = db.prepare(
    "SELECT COUNT(*) AS total FROM products"
).get().total;

const orderCount = db.prepare(
    "SELECT COUNT(*) AS total FROM orders"
).get().total;

const itemCount = db.prepare(
    "SELECT COUNT(*) AS total FROM order_items"
).get().total;

console.log("================================");
console.log("DATABASE UPDATED SUCCESSFULLY");
console.log("Products:", productCount);
console.log("Orders:", orderCount);
console.log("Order items:", itemCount);
console.log("================================");

module.exports = db;
