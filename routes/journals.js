import { Router } from 'express';
import {
  addComment, createJournal, deleteJournal, deleteJournalComment, getReadableJournal, journalEditConflict, updateJournal
} from '../data/journals.js';
import { addUserPermission, getAllJournalPermissions, getUserPermission, removeUserPermission, updateUserPermission } from '../data/shareLink.js';
import { requireAuthentication } from '../middleware.js';
import { loadJournalPages, registerPageRoutes } from './pages.js';
import {searchOwnedJournals} from '../data/search.js';

const router = Router();

const renderJournalError = (res, error) => {
  if (error === 'Comment not found') {
    return res.status(404).render('error', {title: 'Comment not found', error: 'This comment is unavailable.'});
  }
  if (error === 'Journal not found') {
    return res.status(404).render('error', {
      title: 'Journal not found', error: 'This journal is unavailable.'
    });
  }
  if (typeof error === 'string') {
    return res.status(400).render('error', { title: 'Invalid journal request', error });
  }
  return res.status(500).render('error', { title: 'Error', error: 'Internal Server Error' });
};

const renderJournalForm = (res, body = {}, error, status = error ? 400 : 200) => {
  const journal = res.locals.journal;
  const editing = Boolean(journal);
  const {
    title = journal?.title, 
    description = journal?.description, 
    privacy, 
    tags = (journal?.tags ?? []).map((tag) => tag.name).join(', '),
    editVersion = journal?.editVersion
  } = body;

  return res.status(status).render('journal/new', {
    title: editing ? 'Edit Journal' : 'New Journal',
    editing,
    error,
    editConflict: status === 409,
    formEditVersion: editVersion,
    formTitle: typeof title === 'string' ? title : '',
    formDescription: typeof description === 'string' ? description : '',
    formTags: typeof tags === 'string' ? tags : '',
    publicSelected: privacy === 'public'
  });
};

router.use((req, res, next) => {
  if (req.xhr && !req.session.user) return res.status(401).json({error: 'Sign in again to post a comment.'});
  return requireAuthentication(req, res, next);
});

router.param('journalId', async (req, res, next, journalId) => {
  try {
    const userId = req.session.user._id;
    const journal = await getReadableJournal(userId, journalId, req.session.user.username);
    res.locals.journal = journal;
    res.locals.isOwner = journal.userId === userId;
    res.locals.showComments = journal.privacy === 'public';
    if (res.locals.isOwner) {
      res.locals.canEditJournalPages = true;
    } else {
      try {
        const permission = await getUserPermission(journalId, req.session.user.username);
        res.locals.canEditJournalPages = permission.permission === 'edit';
      } catch {
        res.locals.canEditJournalPages = false;
      }
    }
  } catch (error) {
    return renderJournalError(res, error);
  }
  next();
});

const requireJournalOwner = (req, res, next) => {
  if (!res.locals.isOwner) return renderJournalError(res, 'Journal not found');
  next();
};

router.route('/').get(async (req, res) => {
  try {
    const result = await searchOwnedJournals(
      req.session.user._id,
      req.query ?? {}
    );

    return res.render('journal/index', {
      title: 'Your Journals',
      ...result,
      hasFilters: Boolean(
        result.filters.keyword ||
        result.filters.from ||
        result.filters.to ||
        result.filters.tag
      )
    });
  } catch (error) {
    return renderJournalError(res, error);
  }
});

router.route('/new')
  .get((req, res) => renderJournalForm(res))
  .post(async (req, res) => {
    const body = req.body || {};

    try {
      const journal = await createJournal(req.session.user._id, body.title, body.description, body.privacy, body.tags ?? '');
      return res.redirect(303, `/journals/${journal._id}`);
    } catch (error) {
      if (typeof error === 'string') return renderJournalForm(res, body, error);
      return renderJournalError(res, error);
    }
  });

router.route('/:journalId').get(async (req, res) => {
  try {
    const permissions = res.locals.isOwner
      ? await getAllJournalPermissions(req.params.journalId)
      : [];
    return loadJournalPages(req, res, () => res.render('journal/single', {
      title: res.locals.journal.title,
      permissions
    }));
  } catch (error) {
    return renderJournalError(res, error);
  }
});

router.route('/:journalId/edit')
  .get(requireJournalOwner, (req, res) => renderJournalForm(res))
  .post(requireJournalOwner, async (req, res) => {
    const body = req.body || {};

    try {
      const journal = await updateJournal(req.session.user._id, req.params.journalId, body);
      return res.redirect(303, `/journals/${journal._id}`);
    } catch (error) {
      if (error === journalEditConflict) return renderJournalForm(res, body, error, 409);
      if (typeof error === 'string' && error !== 'Journal not found') {
        return renderJournalForm(res, body, error);
      }
      return renderJournalError(res, error);
    }
  });

router.route('/:journalId/delete')
  .get(requireJournalOwner, (req, res) => {
    res.render('journal/single', { title: 'Delete Journal', confirmDelete: true });
  })
  .post(requireJournalOwner, async (req, res) => {
    try {
      await deleteJournal(req.session.user._id, req.params.journalId);
      return res.redirect(303, '/journals');
    } catch (error) {
      return renderJournalError(res, error);
    }
});

//Ajax Routes
router.post(['/:journalId/comments', '/:journalId/comments/complete'], async (req, res) => {
  const {comment} = req.body || {};
  const asynchronous = req.is('application/json');
  try {
    if (!res.locals.showComments) throw 'Journal not found';
    const journal = await addComment(req.session.user._id, req.params.journalId, comment);
    if (asynchronous) return res.render('partials/displayComments', {layout: false, journal});
    return res.redirect(303, `/journals/${journal._id}`);
  } catch (error) {
    const status = error === 'Journal not found' ? 404 : typeof error === 'string' ? 400 : 500;
    const message = status === 400 ? error : 'Could not add comment.';
    if (asynchronous) return res.status(status).json({error: message});
    if (status !== 400) return renderJournalError(res, error);
    return loadJournalPages(req, res, () => res.status(400).render('journal/single', {
      title: res.locals.journal.title, commentError: message,
      commentText: typeof comment === 'string' ? comment : ''
    }));
  }
});

router.post('/:journalId/comments/:commentId/delete', requireJournalOwner, async (req, res) => {
  const {journalId, commentId} = req.params;
  try {
    await deleteJournalComment(req.session.user._id, journalId, commentId);
    return res.redirect(303, '/journals/' + res.locals.journal._id);
  } catch (error) {
    return renderJournalError(res, error);
  }
});

router.post('/:journalId/share', requireJournalOwner, async (req, res) => {
  const {'share-username': username, 'share-perm': perm} = req.body;

  try {
    await addUserPermission(req.params.journalId, username, perm);
    return res.redirect(303, `/journals/${req.params.journalId}`);
  } catch (error) {
    const status = typeof error === 'string' ? 400 : 500;
    const shareError = status === 400 ? error : 'Could not update permission.';
    try {
      const permissions = await getAllJournalPermissions(req.params.journalId);
      return res.status(status).render('journal/single', {title: res.locals.journal.title, shareError, permissions});
    } catch (permissionsError) {
      return renderJournalError(res, permissionsError);
    }
  }
});

router.post('/:journalId/deleteShare', requireJournalOwner, async (req, res) => {
  const {'share-username': username} = req.body;

  try {
    await removeUserPermission(req.params.journalId, username);
    return res.redirect(303, `/journals/${req.params.journalId}`);
  } catch (error) {
    const status = typeof error === 'string' ? 400 : 500;
    const shareError = status === 400 ? error : 'Could not update permissions.';
    try {
      const permissions = await getAllJournalPermissions(req.params.journalId);
      return res.status(status).render('journal/single', {title: res.locals.journal.title, shareError, permissions});
    } catch (permissionsError) {
      return renderJournalError(res, permissionsError);
    }
  }
});

router.post('/:journalId/editShare', requireJournalOwner, async (req, res) => {
  const {'share-username': username, 'edit-perm': perm} = req.body;

  try {
    await updateUserPermission(req.params.journalId, username, perm);
    return res.redirect(303, `/journals/${req.params.journalId}`);
  } catch (error) {
    const status = typeof error === 'string' ? 400 : 500;
    const shareError = status === 400 ? error : 'Could not update permissions.';
    try {
      const permissions = await getAllJournalPermissions(req.params.journalId);
      return res.status(status).render('journal/single', {title: res.locals.journal.title, shareError, permissions});
    } catch (permissionsError) {
      return renderJournalError(res, permissionsError);
    }
  }
});

registerPageRoutes(router);

export default router;
