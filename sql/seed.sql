-- BookNest Reference Seed Data
-- Note: scripts/initDb.js generates live bcrypt hashes at runtime and seeds these records idempotently.

INSERT INTO categories (name, slug, description) VALUES
('Software Engineering', 'software-engineering', 'Architecture, clean code, algorithms, and modern full-stack engineering guides.'),
('Fiction & Classics', 'fiction-classics', 'Timeless literary works, dystopian novels, and celebrated modern fiction.'),
('Business & Economics', 'business-economics', 'Strategy, product innovation, startups, and economic thinking.'),
('Science & AI', 'science-ai', 'Artificial intelligence, astrophysics, human evolution, and scientific discovery.'),
('Self-Development', 'self-development', 'Practical frameworks for habits, focus, and lifelong mastery.'),
('History & Biography', 'history-biography', 'World history, technology pioneers, and compelling historical narratives.');

INSERT INTO books (category_id, title, author, isbn, description, price, stock_quantity, image_url, published_year) VALUES
(1, 'Clean Code: A Handbook of Agile Software Craftsmanship', 'Robert C. Martin', '9780132350884', 'A practical guide to writing readable, maintainable, and testable code through real-world refactoring case studies and timeless engineering principles.', 34.99, 18, 'https://covers.openlibrary.org/b/isbn/9780132350884-L.jpg', 2008),
(1, 'Designing Data-Intensive Applications', 'Martin Kleppmann', '9781449373320', 'An authoritative exploration of distributed systems, replication, partitioning, consistency models, and batch/stream processing architectures.', 42.50, 14, 'https://covers.openlibrary.org/b/isbn/9781449373320-L.jpg', 2017),
(1, 'The Pragmatic Programmer', 'David Thomas & Andrew Hunt', '9780135957059', 'Twentieth-anniversary edition packed with practical advice on software craftsmanship, debugging, automation, and career-long adaptability.', 36.00, 22, 'https://covers.openlibrary.org/b/isbn/9780135957059-L.jpg', 2019),
(2, '1984', 'George Orwell', '9780451524935', 'Orwell''s chilling vision of totalitarian surveillance, linguistic control, and one citizen''s quiet rebellion in Airstrip One.', 9.99, 30, 'https://covers.openlibrary.org/b/isbn/9780451524935-L.jpg', 1949),
(2, 'The Great Gatsby', 'F. Scott Fitzgerald', '9780743273565', 'A shimmering portrait of ambition, illusion, and Jazz Age excess on Long Island, narrated through the eyes of Nick Carraway.', 8.99, 25, 'https://covers.openlibrary.org/b/isbn/9780743273565-L.jpg', 1925),
(3, 'Zero to One', 'Peter Thiel & Blake Masters', '9780804139298', 'Notes on startups and building the future by creating genuinely new value rather than competing in saturated markets.', 14.50, 16, 'https://covers.openlibrary.org/b/isbn/9780804139298-L.jpg', 2014),
(3, 'Thinking, Fast and Slow', 'Daniel Kahneman', '9780374533557', 'Nobel laureate Daniel Kahneman examines the two systems that drive human judgment, cognitive biases, and economic decision-making.', 13.99, 20, 'https://covers.openlibrary.org/b/isbn/9780374533557-L.jpg', 2011),
(4, 'Artificial Intelligence: A Modern Approach', 'Stuart Russell & Peter Norvig', '9780134610993', 'The standard reference covering search, probabilistic reasoning, machine learning, natural language processing, and intelligent agents.', 64.99, 7, 'https://covers.openlibrary.org/b/isbn/9780134610993-L.jpg', 2020),
(4, 'A Brief History of Time', 'Stephen Hawking', '9780553380163', 'An accessible journey from the Big Bang to black holes, quantum mechanics, and the nature of space and time.', 11.99, 19, 'https://covers.openlibrary.org/b/isbn/9780553380163-L.jpg', 1988),
(5, 'Atomic Habits', 'James Clear', '9780735211292', 'A proven framework for compounding tiny daily improvements into remarkable personal and professional results.', 15.99, 35, 'https://covers.openlibrary.org/b/isbn/9780735211292-L.jpg', 2018),
(5, 'Deep Work', 'Cal Newport', '9781455586691', 'Rules for focused success in a distracted world, demonstrating how deliberate concentration produces rare and valuable skills.', 14.99, 4, 'https://covers.openlibrary.org/b/isbn/9781455586691-L.jpg', 2016),
(6, 'Sapiens: A Brief History of Humankind', 'Yuval Noah Harari', '9780062316097', 'A sweeping narrative tracing how Homo sapiens shaped societies, economies, science, and shared myths across millennia.', 16.50, 21, 'https://covers.openlibrary.org/b/isbn/9780062316097-L.jpg', 2015);
