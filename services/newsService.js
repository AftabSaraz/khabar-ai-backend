const axios = require('axios');
require('dotenv').config();

class NewsService {
  constructor() {
    this.newsApiKey = process.env.NEWS_API_KEY;
    this.anthropicApiKey = process.env.ANTHROPIC_API_KEY;
    this.newsApiUrl = 'https://newsapi.org/v2';
  }

  /**
   * Fetch latest news from NewsAPI
   */
  async fetchNews(category = null, limit = 10) {
    try {
      const endpoint = 'top-headlines';
      const params = {
        apiKey: this.newsApiKey,
        language: 'en',
        pageSize: limit,
      };

      if (category && category !== 'all') {
        params.category = category;
      } else {
        params.country = 'us';
      }

      const response = await axios.get(`${this.newsApiUrl}/${endpoint}`, { params });

      if (response.data.status === 'ok') {
        return response.data.articles.filter(article =>
          article.title &&
          article.description &&
          article.title !== '[Removed]'
        );
      }

      return [];
    } catch (error) {
      console.error('Error fetching news:', error.message);
      return [];
    }
  }

  /**
   * Detect media types present in article content and URL
   */
  detectMediaTypes(article) {
    const mediaTypes = [];
    const content = (article.content || '') + ' ' + (article.description || '') + ' ' + (article.url || '');
    const contentLower = content.toLowerCase();

    // Detect YouTube
    if (
      contentLower.includes('youtube.com') ||
      contentLower.includes('youtu.be') ||
      contentLower.includes('youtube') ||
      contentLower.includes('video')
    ) {
      mediaTypes.push({ type: 'youtube', icon: '▶', label: 'Video' });
    }

    // Detect Twitter/X
    if (
      contentLower.includes('twitter.com') ||
      contentLower.includes('x.com/') ||
      contentLower.includes('tweet') ||
      contentLower.includes('tweeted') ||
      contentLower.includes('@')
    ) {
      mediaTypes.push({ type: 'twitter', icon: '𝕏', label: 'Social' });
    }

    // Detect images (article has main image already, detect if content references more)
    if (article.urlToImage) {
      mediaTypes.push({ type: 'image', icon: '📷', label: 'Photos' });
    }

    // Detect location/maps
    if (
      contentLower.includes('location') ||
      contentLower.includes('map') ||
      contentLower.includes('city') ||
      contentLower.includes('country') ||
      contentLower.includes('region') ||
      contentLower.includes('state') ||
      contentLower.includes('washington') ||
      contentLower.includes('new york') ||
      contentLower.includes('california') ||
      contentLower.includes('london') ||
      contentLower.includes('area') ||
      contentLower.match(/\b[A-Z][a-z]+,\s*[A-Z]{2}\b/) // City, ST pattern
    ) {
      mediaTypes.push({ type: 'location', icon: '📍', label: 'Location' });
    }

    // Detect links/sources
    const urlCount = (content.match(/https?:\/\//g) || []).length;
    if (urlCount > 1) {
      mediaTypes.push({ type: 'links', icon: '🔗', label: 'Links' });
    }

    return mediaTypes;
  }

  /**
   * Extract YouTube video ID from content
   */
  extractYouTubeId(content) {
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    ];
    for (const pattern of patterns) {
      const match = content.match(pattern);
      if (match) return match[1];
    }
    return null;
  }

  /**
   * Generate AI summary using Anthropic Claude
   */
  async generateSummary(content, title) {
    try {
      if (!this.anthropicApiKey || this.anthropicApiKey === 'your-anthropic-api-key-here' || this.anthropicApiKey === 'placeholder-anthropic-key') {
        return this.generateMockSummary(content, title);
      }

      const response = await axios.post(
        'https://api.anthropic.com/v1/messages',
        {
          model: 'claude-sonnet-4-20250514',
          max_tokens: 200,
          messages: [
            {
              role: 'user',
              content: `Summarize this news article in 2-3 clear, concise sentences that capture the key points. Make it engaging and informative.

Title: ${title}

Article: ${content}

Summary:`
            }
          ]
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': this.anthropicApiKey,
            'anthropic-version': '2023-06-01'
          }
        }
      );

      return response.data.content[0].text.trim();
    } catch (error) {
      console.error('Error generating summary:', error.message);
      return this.generateMockSummary(content, title);
    }
  }

  /**
   * Generate mock summary for demo/testing
   */
  generateMockSummary(content, title) {
    if (!content || content.length < 50) {
      return `${title} - This article provides insights into recent developments and their potential impact.`;
    }

    const sentences = content.split(/[.!?]+/).filter(s => s.trim().length > 20);
    const firstSentences = sentences.slice(0, 2).join('. ').substring(0, 250);
    return firstSentences + (firstSentences.endsWith('.') ? '' : '.');
  }

  /**
   * Calculate estimated read time
   */
  calculateReadTime(content) {
    if (!content) return 1;
    const wordsPerMinute = 200;
    const wordCount = content.split(/\s+/).length;
    return Math.max(1, Math.ceil(wordCount / wordsPerMinute));
  }

  /**
   * Process article with AI summary and media detection
   */
  async processArticle(article) {
    const content = article.content || article.description || '';
    const summary = await this.generateSummary(content, article.title);
    const readTime = this.calculateReadTime(content);
    const mediaTypes = this.detectMediaTypes(article);

    return {
      title: article.title,
      original_content: content,
      summary: summary,
      source_name: article.source?.name || 'Unknown',
      source_url: article.url,
      image_url: article.urlToImage,
      author: article.author,
      published_at: article.publishedAt,
      read_time: readTime,
      media_types: JSON.stringify(mediaTypes),
    };
  }
}

module.exports = new NewsService();
