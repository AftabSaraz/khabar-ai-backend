const db = require('../config/database');

class CategoriesController {
  /**
   * Get all categories
   */
  async getCategories(req, res) {
    try {
      const result = await db.query(`
        SELECT c.*, COUNT(a.id) as article_count
        FROM categories c
        LEFT JOIN articles a ON c.id = a.category_id
        GROUP BY c.id
        ORDER BY c.name
      `);

      res.json({
        success: true,
        categories: result.rows,
      });
    } catch (error) {
      console.error('Error fetching categories:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch categories',
      });
    }
  }
}

module.exports = new CategoriesController();
