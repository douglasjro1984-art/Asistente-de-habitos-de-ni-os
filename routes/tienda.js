const router = require('express').Router();
const auth   = require('../middleware/auth');
const ctrl   = require('../controllers/tiendaController');

router.post('/comprar',          auth, ctrl.comprar);
router.get ('/notificaciones',   auth, ctrl.notificaciones);
router.put ('/notificaciones/leer', auth, ctrl.marcarLeidas);

module.exports = router;
