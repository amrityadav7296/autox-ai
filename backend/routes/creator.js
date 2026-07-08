const express = require('express');
const router = express.Router();
const {
    getCreators,
    addCreator,
    deleteCreator,
    toggleAuto,
    generateFromCreator,
} = require('../controllers/creatorController');
const { protect } = require('../middleware/auth');

router.get('/', protect, getCreators);
router.post('/', protect, addCreator);
router.delete('/:id', protect, deleteCreator);
router.patch('/:id/toggle', protect, toggleAuto);
router.post('/:id/generate', protect, generateFromCreator);

module.exports = router;
