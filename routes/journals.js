import { Router } from 'express';
import {addComment, createJournal, getJournalById} from '../data/journals.js';
import {requireAuthentication} from '../middleware.js';
import xss from 'xss';

//here for initial testing
const router = Router();

router.get('/', (req, res) => {
  res.render('journal/index', { title: 'Journals' });
});

router.post('/', requireAuthentication, async (req, res) => {
  const {title} = req.body || {};

  try {
    const journalId = await createJournal(title, req.session.user._id);
    return res.redirect(`/journal/${journalId}`);
  } catch (error) {
    return res.status(400).render('journal/index', {title: 'Journals', error});
  }
});

router.post('/:journalId/comments', requireAuthentication, async (req, res) => {
  const {comment} = req.body;

  try {
    await addComment(req.params.journalId, req.session.user._id, comment);
    return res.redirect(`/journal/${req.params.journalId}`);
  } catch (error) {
    return res.status(400).render('error', {title: 'Error', error});
  }
});

router.get('/:journalId', requireAuthentication, async (req, res) => {
  try {
    const journal = await getJournalById(req.params.journalId);
    const isOwner = journal.userId && journal.userId.toString() === req.session.user._id;
    return res.render('journal/single', {title: journal.name, journal, isOwner});
  } catch (error) {
    if (typeof error === 'string') {
      return res.status(400).json({success: false, error});
    }

    return res.status(500).render('error', {title: 'Error', error: 'Internal Server Error'});
  }
});

//Ajax routes for adding comments
router.post('/:journalId/comments/complete', requireAuthentication, async (req, res) => {
  const {comment} = req.body;

  try {
    let cleanComment = xss(comment);
    await addComment(req.params.journalId, req.session.user._id, cleanComment);
    const journal = await getJournalById(req.params.journalId);
    return res.render('partials/displayComments', {layout: null, journal});
  } catch (error) {
    if (typeof error === 'string') {
      return res.status(400).json({success: false, error});
    }
    return res.status(500).json({success: false, error: 'Internal Server Error'});
  }
});
export default router;