require('dotenv/config');
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const bcrypt = require('bcryptjs');

async function ensureDatabaseExists() {
    if (process.env.DATABASE_URL) {
        return;
    }

    const targetDb = process.env.DB_NAME || 'booknest_db';
    if (!/^[a-zA-Z0-9_]+$/.test(targetDb)) {
        throw new Error(`Invalid DB_NAME: ${targetDb}`);
    }

    const adminClient = new Client({
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT || 5432),
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD || '',
        database: 'postgres',
        ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
    });

    await adminClient.connect();
    try {
        const res = await adminClient.query('SELECT 1 FROM pg_database WHERE datname = $1', [targetDb]);
        if (res.rowCount === 0) {
            await adminClient.query(`CREATE DATABASE "${targetDb}"`);
            console.log(`Created PostgreSQL database "${targetDb}".`);
        } else {
            console.log(`Database "${targetDb}" already exists.`);
        }
    } finally {
        await adminClient.end();
    }
}

async function seedDatabase(client) {
    const schemaPath = path.join(__dirname, '..', 'sql', 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    await client.query(schemaSql);

    const adminHash = await bcrypt.hash('Admin@1234', 12);
    const customerHash = await bcrypt.hash('Customer@1234', 12);

    const userRes = await client.query(
        `INSERT INTO users (full_name, email, password_hash, role, phone, shipping_address)
         VALUES
           ($1, $2, $3, 'admin', '+44 24 7688 7688', 'Priory Street, Coventry CV1 5FB, UK'),
           ($4, $5, $6, 'customer', '+44 24 7612 3456', '24 Gosford Street, Coventry CV1 5DL, UK')
         RETURNING id, email, role`,
        [
            'BookNest Administrator',
            'admin@booknest.co.uk',
            adminHash,
            'Sabrina Karimova',
            'customer@booknest.co.uk',
            customerHash
        ]
    );

    const adminId = userRes.rows[0].id;
    const customerId = userRes.rows[1].id;

    const categories = [
        ['Software Engineering', 'software-engineering', 'Architecture, clean code, algorithms, and modern full-stack engineering guides.'],
        ['Fiction & Classics', 'fiction-classics', 'Timeless literary works, dystopian novels, and celebrated modern fiction.'],
        ['Business & Economics', 'business-economics', 'Strategy, product innovation, startups, and economic thinking.'],
        ['Science & AI', 'science-ai', 'Artificial intelligence, astrophysics, human evolution, and scientific discovery.'],
        ['Self-Development', 'self-development', 'Practical frameworks for habits, focus, and lifelong mastery.'],
        ['History & Biography', 'history-biography', 'World history, technology pioneers, and compelling historical narratives.']
    ];

    const categoryMap = {};
    for (const [name, slug, description] of categories) {
        const res = await client.query(
            'INSERT INTO categories (name, slug, description) VALUES ($1, $2, $3) RETURNING id, slug',
            [name, slug, description]
        );
        categoryMap[res.rows[0].slug] = res.rows[0].id;
    }

    const books = [
        [
            'software-engineering',
            'Clean Code: A Handbook of Agile Software Craftsmanship',
            'Robert C. Martin',
            '9780132350884',
            'A practical guide to writing readable, maintainable, and testable code through real-world refactoring case studies and timeless engineering principles.',
            34.99,
            18,
            'https://covers.openlibrary.org/b/isbn/9780132350884-L.jpg',
            2008
        ],
        [
            'software-engineering',
            'Designing Data-Intensive Applications',
            'Martin Kleppmann',
            '9781449373320',
            'An authoritative exploration of distributed systems, replication, partitioning, consistency models, and batch/stream processing architectures.',
            42.50,
            14,
            'https://covers.openlibrary.org/b/isbn/9781449373320-L.jpg',
            2017
        ],
        [
            'software-engineering',
            'The Pragmatic Programmer',
            'David Thomas & Andrew Hunt',
            '9780135957059',
            'Twentieth-anniversary edition packed with practical advice on software craftsmanship, debugging, automation, and career-long adaptability.',
            36.00,
            22,
            'https://covers.openlibrary.org/b/isbn/9780135957059-L.jpg',
            2019
        ],
        [
            'fiction-classics',
            '1984',
            'George Orwell',
            '9780451524935',
            'Orwell\'s chilling vision of totalitarian surveillance, linguistic control, and one citizen\'s quiet rebellion in Airstrip One.',
            9.99,
            30,
            'https://covers.openlibrary.org/b/isbn/9780451524935-L.jpg',
            1949
        ],
        [
            'fiction-classics',
            'The Great Gatsby',
            'F. Scott Fitzgerald',
            '9780743273565',
            'A shimmering portrait of ambition, illusion, and Jazz Age excess on Long Island, narrated through the eyes of Nick Carraway.',
            8.99,
            25,
            'https://covers.openlibrary.org/b/isbn/9780743273565-L.jpg',
            1925
        ],
        [
            'business-economics',
            'Zero to One',
            'Peter Thiel & Blake Masters',
            '9780804139298',
            'Notes on startups and building the future by creating genuinely new value rather than competing in saturated markets.',
            14.50,
            16,
            'https://covers.openlibrary.org/b/isbn/9780804139298-L.jpg',
            2014
        ],
        [
            'business-economics',
            'Thinking, Fast and Slow',
            'Daniel Kahneman',
            '9780374533557',
            'Nobel laureate Daniel Kahneman examines the two systems that drive human judgment, cognitive biases, and economic decision-making.',
            13.99,
            20,
            'https://covers.openlibrary.org/b/isbn/9780374533557-L.jpg',
            2011
        ],
        [
            'science-ai',
            'Artificial Intelligence: A Modern Approach',
            'Stuart Russell & Peter Norvig',
            '9780134610993',
            'The standard reference covering search, probabilistic reasoning, machine learning, natural language processing, and intelligent agents.',
            64.99,
            7,
            'https://covers.openlibrary.org/b/isbn/9780134610993-L.jpg',
            2020
        ],
        [
            'science-ai',
            'A Brief History of Time',
            'Stephen Hawking',
            '9780553380163',
            'An accessible journey from the Big Bang to black holes, quantum mechanics, and the nature of space and time.',
            11.99,
            19,
            'https://covers.openlibrary.org/b/isbn/9780553380163-L.jpg',
            1988
        ],
        [
            'self-development',
            'Atomic Habits',
            'James Clear',
            '9780735211292',
            'A proven framework for compounding tiny daily improvements into remarkable personal and professional results.',
            15.99,
            35,
            'https://covers.openlibrary.org/b/isbn/9780735211292-L.jpg',
            2018
        ],
        [
            'self-development',
            'Deep Work',
            'Cal Newport',
            '9781455586691',
            'Rules for focused success in a distracted world, demonstrating how deliberate concentration produces rare and valuable skills.',
            14.99,
            4,
            'https://covers.openlibrary.org/b/isbn/9781455586691-L.jpg',
            2016
        ],
        [
            'history-biography',
            'Sapiens: A Brief History of Humankind',
            'Yuval Noah Harari',
            '9780062316097',
            'A sweeping narrative tracing how Homo sapiens shaped societies, economies, science, and shared myths across millennia.',
            16.50,
            21,
            'https://covers.openlibrary.org/b/isbn/9780062316097-L.jpg',
            2015
        ]
    ];

    const insertedBooks = [];
    for (const b of books) {
        const res = await client.query(
            `INSERT INTO books (category_id, title, author, isbn, description, price, stock_quantity, image_url, published_year)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             RETURNING id, title, price`,
            [categoryMap[b[0]], b[1], b[2], b[3], b[4], b[5], b[6], b[7], b[8]]
        );
        insertedBooks.push(res.rows[0]);
    }

    const sampleReviews = [
        [insertedBooks[0].id, customerId, 5, 'Essential reading for writing clean modular APIs and maintainable backend code.'],
        [insertedBooks[1].id, customerId, 5, 'The clearest explanation of distributed transactions, indexing, and replication.'],
        [insertedBooks[3].id, customerId, 4, 'A gripping classic that remains relevant decades after publication.'],
        [insertedBooks[9].id, adminId, 5, 'Practical daily strategies that are easy to apply during university coursework.']
    ];

    for (const [bookId, userId, rating, comment] of sampleReviews) {
        await client.query(
            'INSERT INTO reviews (book_id, user_id, rating, comment) VALUES ($1, $2, $3, $4)',
            [bookId, userId, rating, comment]
        );
    }

    // Order 1 (delivered)
    const order1Total = Number(insertedBooks[0].price) + Number(insertedBooks[3].price);
    const order1Res = await client.query(
        `INSERT INTO orders (user_id, total_amount, status, shipping_address, payment_method)
         VALUES ($1, $2, 'delivered', '24 Gosford Street, Coventry CV1 5DL, UK', 'card_simulated')
         RETURNING id`,
        [customerId, order1Total.toFixed(2)]
    );
    await client.query(
        `INSERT INTO order_items (order_id, book_id, quantity, unit_price)
         VALUES ($1, $2, 1, $3), ($1, $4, 1, $5)`,
        [order1Res.rows[0].id, insertedBooks[0].id, insertedBooks[0].price, insertedBooks[3].id, insertedBooks[3].price]
    );

    // Order 2 (processing)
    const order2Total = Number(insertedBooks[1].price) + Number(insertedBooks[9].price) * 2;
    const order2Res = await client.query(
        `INSERT INTO orders (user_id, total_amount, status, shipping_address, payment_method)
         VALUES ($1, $2, 'processing', '24 Gosford Street, Coventry CV1 5DL, UK', 'paypal_simulated')
         RETURNING id`,
        [customerId, order2Total.toFixed(2)]
    );
    await client.query(
        `INSERT INTO order_items (order_id, book_id, quantity, unit_price)
         VALUES ($1, $2, 1, $3), ($1, $4, 2, $5)`,
        [order2Res.rows[0].id, insertedBooks[1].id, insertedBooks[1].price, insertedBooks[9].id, insertedBooks[9].price]
    );

    console.log(
        `Seeded ${userRes.rowCount} users, ${categories.length} categories, ${insertedBooks.length} books, ${sampleReviews.length} reviews, and 2 orders.`
    );
}

async function runInit() {
    await ensureDatabaseExists();

    const dbConfig = process.env.DATABASE_URL
        ? {
              connectionString: process.env.DATABASE_URL,
              ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
          }
        : {
              host: process.env.DB_HOST || 'localhost',
              port: Number(process.env.DB_PORT || 5432),
              user: process.env.DB_USER || 'postgres',
              password: process.env.DB_PASSWORD || '',
              database: process.env.DB_NAME || 'booknest_db',
              ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
          };

    const client = new Client(dbConfig);
    await client.connect();
    try {
        await seedDatabase(client);
    } finally {
        await client.end();
    }
}

if (require.main === module) {
    runInit()
        .then(() => {
            console.log('Database initialization complete.');
            process.exit(0);
        })
        .catch((err) => {
            console.error('Database initialization failed:', err);
            process.exit(1);
        });
}

module.exports = { runInit, seedDatabase, ensureDatabaseExists };
