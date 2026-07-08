const express = require('express');
const router = express.Router();
const {
    getUsers,
    getPosts,
    getAnalytics,
    updateUser,
    deleteUser,
} = require('../controllers/adminController');
const { protect } = require('../middleware/auth');
const { isAdmin } = require('../middleware/admin');

// All admin routes require auth + admin role
router.use(protect, isAdmin);

router.get('/users', getUsers);
router.get('/posts', getPosts);
router.get('/analytics', getAnalytics);
router.patch('/users/:id', updateUser);
router.delete('/users/:id', deleteUser);

module.exports = router;
