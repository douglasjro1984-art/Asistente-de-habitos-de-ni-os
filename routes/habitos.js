const router = require('express').Router();
const auth   = require('../middleware/auth');
const ctrl   = require('../controllers/habitosController');

// Rutas especiales ANTES de /:id
router.get   ('/categorias',         auth, ctrl.getCategorias);
router.get   ('/registros',          auth, ctrl.historial);
router.post  ('/completar',          auth, ctrl.completar);
router.delete('/registros/:id',      auth, ctrl.deshacerCompletacion);
router.post  ('/penalizar/:id',      auth, ctrl.penalizar);
router.get   ('/hijos',              auth, ctrl.getHijos);  

// CRUD de hábitos
router.get   ('/',    auth, ctrl.getAll);
router.get   ('/:id', auth, ctrl.getOne);
router.post  ('/',    auth, ctrl.create);
router.put   ('/:id', auth, ctrl.update);
router.delete('/:id', auth, ctrl.remove);


module.exports = router;