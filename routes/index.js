const express = require('express');
const router = express.Router();
const articlesController = require('../controllers/articlesController');
const categoriesController = require('../controllers/categoriesController');

// Categories routes
router.get('/categories', categoriesController.getCategories);

// Articles routes
router.get('/articles', articlesController.getArticles);
router.get('/articles/:id', articlesController.getArticleById);
router.post('/articles/refresh', articlesController.refreshNews);

// Bookmarks routes
router.get('/bookmarks', articlesController.getBookmarks);
router.post('/bookmarks/:articleId', articlesController.addBookmark);
router.delete('/bookmarks/:articleId', articlesController.removeBookmark);

// Health check
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'KhabarAI API is running',
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
