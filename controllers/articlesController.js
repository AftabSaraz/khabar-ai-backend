const db = require('../config/database');
const newsService = require('../services/newsService');

class ArticlesController {
  /**
   * Get all articles with optional filtering
   */
  async getArticles(req, res) {
    try {
      const { category, limit = 20, offset = 0 } = req.query;

      let query = `
        SELECT a.*, c.name as category_name, c.slug as category_slug, c.icon as category_icon
        FROM articles a
        LEFT JOIN categories c ON a.category_id = c.id
      `;

      const params = [];
      
      if (category && category !== 'all') {
        query += ` WHERE c.slug = $1`;
        params.push(category);
        query += ` ORDER BY a.published_at DESC LIMIT $2 OFFSET $3`;
        params.push(limit, offset);
      } else {
        query += ` ORDER BY a.published_at DESC LIMIT $1 OFFSET $2`;
        params.push(limit, offset);
      }

      const result = await db.query(query, params);

      res.json({
        success: true,
        articles: result.rows,
        count: result.rows.length,
      });
    } catch (error) {
      console.error('Error fetching articles:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch articles',
      });
    }
  }

  /**
   * Get single article by ID
   */
  async getArticleById(req, res) {
    try {
      const { id } = req.params;

      const result = await db.query(`
        SELECT a.*, c.name as category_name, c.slug as category_slug, c.icon as category_icon
        FROM articles a
        LEFT JOIN categories c ON a.category_id = c.id
        WHERE a.id = $1
      `, [id]);

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          error: 'Article not found',
        });
      }

      res.json({
        success: true,
        article: result.rows[0],
      });
    } catch (error) {
      console.error('Error fetching article:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch article',
      });
    }
  }

  /**
   * Fetch and store fresh news from NewsAPI
   */
  async refreshNews(req, res) {
    try {
      const { category } = req.query;

      // Fetch news articles
      const articles = await newsService.fetchNews(category, 10);

      if (articles.length === 0) {
        return res.json({
          success: true,
          message: 'No new articles found',
          added: 0,
        });
      }

      // Get category ID
      let categoryId = null;
      if (category && category !== 'all') {
        const catResult = await db.query(
          'SELECT id FROM categories WHERE slug = $1',
          [category]
        );
        if (catResult.rows.length > 0) {
          categoryId = catResult.rows[0].id;
        }
      }

      let addedCount = 0;

      // Process and store each article
      for (const article of articles) {
        try {
          // Check if article already exists
          const existing = await db.query(
            'SELECT id FROM articles WHERE source_url = $1',
            [article.url]
          );

          if (existing.rows.length > 0) {
            continue;
          }

          // Process article with AI
          const processedArticle = await newsService.processArticle(article);

          // Insert into database
          await db.query(`
            INSERT INTO articles (
              title, original_content, summary, source_name, source_url,
              image_url, author, category_id, published_at, read_time, media_types
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          `, [
            processedArticle.title,
            processedArticle.original_content,
            processedArticle.summary,
            processedArticle.source_name,
            processedArticle.source_url,
            processedArticle.image_url,
            processedArticle.author,
            categoryId,
            processedArticle.published_at,
            processedArticle.read_time,
            processedArticle.media_types,
          ]);

          addedCount++;
        } catch (err) {
          console.error('Error processing article:', err.message);
        }
      }

      res.json({
        success: true,
        message: `Successfully added ${addedCount} articles`,
        added: addedCount,
      });
    } catch (error) {
      console.error('Error refreshing news:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to refresh news',
      });
    }
  }

  /**
   * Get user's bookmarked articles
   */
  async getBookmarks(req, res) {
    try {
      const userId = req.user?.id || 1; // Default to user 1 for demo

      const result = await db.query(`
        SELECT a.*, c.name as category_name, c.slug as category_slug, c.icon as category_icon, b.created_at as bookmarked_at
        FROM bookmarks b
        JOIN articles a ON b.article_id = a.id
        LEFT JOIN categories c ON a.category_id = c.id
        WHERE b.user_id = $1
        ORDER BY b.created_at DESC
      `, [userId]);

      res.json({
        success: true,
        bookmarks: result.rows,
      });
    } catch (error) {
      console.error('Error fetching bookmarks:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch bookmarks',
      });
    }
  }

  /**
   * Add bookmark
   */
  async addBookmark(req, res) {
    try {
      const { articleId } = req.params;
      const userId = req.user?.id || 1; // Default to user 1 for demo

      await db.query(`
        INSERT INTO bookmarks (user_id, article_id)
        VALUES ($1, $2)
        ON CONFLICT (user_id, article_id) DO NOTHING
      `, [userId, articleId]);

      res.json({
        success: true,
        message: 'Article bookmarked',
      });
    } catch (error) {
      console.error('Error adding bookmark:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to add bookmark',
      });
    }
  }

  /**
   * Remove bookmark
   */
  async removeBookmark(req, res) {
    try {
      const { articleId } = req.params;
      const userId = req.user?.id || 1; // Default to user 1 for demo

      await db.query(`
        DELETE FROM bookmarks
        WHERE user_id = $1 AND article_id = $2
      `, [userId, articleId]);

      res.json({
        success: true,
        message: 'Bookmark removed',
      });
    } catch (error) {
      console.error('Error removing bookmark:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to remove bookmark',
      });
    }
  }
}

module.exports = new ArticlesController();
