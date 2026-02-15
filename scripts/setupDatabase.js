const db = require('../config/database');

const setupDatabase = async () => {
  try {
    console.log('🔧 Setting up database schema...');

    // Create users table
    await db.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        name VARCHAR(255),
        preferences JSONB DEFAULT '{"theme": "dark", "categories": ["technology", "business"]}',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create categories table
    await db.query(`
      CREATE TABLE IF NOT EXISTS categories (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) UNIQUE NOT NULL,
        slug VARCHAR(100) UNIQUE NOT NULL,
        icon VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create articles table
    await db.query(`
      CREATE TABLE IF NOT EXISTS articles (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        original_content TEXT,
        summary TEXT,
        source_name VARCHAR(255),
        source_url TEXT,
        image_url TEXT,
        author VARCHAR(255),
        category_id INTEGER REFERENCES categories(id),
        published_at TIMESTAMP,
        read_time INTEGER,
        is_featured BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create bookmarks table
    await db.query(`
      CREATE TABLE IF NOT EXISTS bookmarks (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        article_id INTEGER REFERENCES articles(id) ON DELETE CASCADE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, article_id)
      );
    `);

    // Create reading_history table
    await db.query(`
      CREATE TABLE IF NOT EXISTS reading_history (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        article_id INTEGER REFERENCES articles(id) ON DELETE CASCADE,
        read_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, article_id)
      );
    `);

    // Create indexes for better performance
    await db.query(`
      CREATE INDEX IF NOT EXISTS idx_articles_category ON articles(category_id);
      CREATE INDEX IF NOT EXISTS idx_articles_published ON articles(published_at DESC);
      CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON bookmarks(user_id);
      CREATE INDEX IF NOT EXISTS idx_reading_history_user ON reading_history(user_id);
    `);

    console.log('✅ Database schema created successfully!');

    // Insert default categories
    const categories = [
      { name: 'Technology', slug: 'technology', icon: '💻' },
      { name: 'Business', slug: 'business', icon: '💼' },
      { name: 'Science', slug: 'science', icon: '🔬' },
      { name: 'Sports', slug: 'sports', icon: '⚽' },
      { name: 'Entertainment', slug: 'entertainment', icon: '🎬' },
      { name: 'Health', slug: 'health', icon: '🏥' },
      { name: 'Politics', slug: 'politics', icon: '🏛️' },
      { name: 'World', slug: 'world', icon: '🌍' },
    ];

    for (const cat of categories) {
      await db.query(`
        INSERT INTO categories (name, slug, icon)
        VALUES ($1, $2, $3)
        ON CONFLICT (slug) DO NOTHING;
      `, [cat.name, cat.slug, cat.icon]);
    }

    console.log('✅ Default categories inserted!');

  } catch (error) {
    console.error('❌ Error setting up database:', error);
    throw error;
  }
};

// Run setup if executed directly
if (require.main === module) {
  setupDatabase()
    .then(() => {
      console.log('🎉 Database setup complete!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Failed to setup database:', error);
      process.exit(1);
    });
}

module.exports = setupDatabase;
