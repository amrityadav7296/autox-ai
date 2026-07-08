const express = require('express');
const router = express.Router();
const { getPosts, getAnalytics, deletePost } = require('../controllers/postController');
const { protect } = require('../middleware/auth');

router.get('/', protect, getPosts);
router.get('/analytics', protect, getAnalytics);
router.delete('/:id', protect, deletePost);

module.exports = router;
