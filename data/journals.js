import {ObjectId} from 'mongodb';
import {journals} from '../config/mongoCollections.js';
import {checkId, checkString} from '../helpers.js';
import {getUserById} from './users.js';

const checkDescription = (description) => {
  if (typeof description !== 'string') throw 'description must be a string';
  return description.trim();
};

const checkPrivacy = (privacy) => {
  privacy = checkString(privacy, 'privacy').toLowerCase();
  if (privacy !== 'private' && privacy !== 'public') {
    throw 'Privacy must be private or public';
  }
  return privacy;
};

const activeJournalsOwnedBy = (userId) => ({
  userId: new ObjectId(checkId(userId, 'user id')),
  deletedAt: null
});

const ownedJournalFilter = (userId, journalId) => ({
  ...activeJournalsOwnedBy(userId),
  _id: new ObjectId(checkId(journalId, 'journal id'))
});

const commentDateFormat = new Intl.DateTimeFormat('en-US', {dateStyle: 'medium', timeStyle: 'short'});

const journalComments = (comments = {}) => {
  const items = Array.isArray(comments) ? comments : Object.values(comments ?? {});
  return items.map((comment) => ({
    ...comment,
    postedAt: comment.createdAt instanceof Date ? commentDateFormat.format(comment.createdAt) : comment.createdAt
  }));
};

const withStringIds = (journal) => ({
  ...journal,
  _id: journal._id.toString(),
  userId: journal.userId.toString(),
  title: journal.title ?? journal.name,
  privacy: journal.privacy ?? 'private',
  comments: journalComments(journal.comments)
});

export const createJournal = async (userId, title, description = '', privacy = 'private') => {
  userId = checkId(userId, 'user id');
  title = checkString(title, 'journal title');
  description = checkDescription(description);
  privacy = checkPrivacy(privacy);

  await getUserById(userId);

  const journal = {
    userId: new ObjectId(userId),
    title,
    description,
    privacy,
    tags: [],
    journalPages: [],
    journalMembers: [],
    comments: [],
    deletedAt: null
  };

  const journalCollection = await journals();
  const {acknowledged, insertedId} = await journalCollection.insertOne(journal);
  if (!acknowledged || !insertedId) throw 'Could not add journal';

  return withStringIds({...journal, _id: insertedId});
};

export const listOwnedJournals = async (userId) => {
  const filter = activeJournalsOwnedBy(userId);
  const journalCollection = await journals();
  const ownedJournals = await journalCollection.find(filter).sort({_id: -1}).toArray();
  return ownedJournals.map(withStringIds);
};

export const getOwnedJournal = async (userId, journalId) => {
  const filter = ownedJournalFilter(userId, journalId);
  const journalCollection = await journals();
  const journal = await journalCollection.findOne(filter);
  if (!journal) throw 'Journal not found';

  return withStringIds(journal);
};

export const getReadableJournal = async (userId, journalId) => {
  const ownerFilter = ownedJournalFilter(userId, journalId);
  const journalCollection = await journals();
  const journal = await journalCollection.findOne({
    _id: ownerFilter._id,
    deletedAt: null,
    $or: [{userId: ownerFilter.userId}, {privacy: 'public'}]
  });
  if (!journal) throw 'Journal not found';

  return withStringIds(journal);
};

export const addComment = async (userId, journalId, text) => {
  const ownerFilter = ownedJournalFilter(userId, journalId);
  text = checkString(text, 'comment');
  const author = await getUserById(userId);
  const comment = {_id: new ObjectId(), authorId: ownerFilter.userId, author: author.username, text, createdAt: new Date()};

  // The comments branch stored comments by ID. Convert that shape on the first new comment.
  const existingComments = {
    $cond: [
      {$isArray: '$comments'},
      '$comments',
      {$map: {input: {$objectToArray: {$ifNull: ['$comments', {}]}}, as: 'entry', in: '$$entry.v'}}
    ]
  };
  const journalCollection = await journals();
  const journal = await journalCollection.findOneAndUpdate(
    {_id: ownerFilter._id, userId: {$ne: ownerFilter.userId}, privacy: 'public', deletedAt: null},
    [{$set: {comments: {$concatArrays: [existingComments, {$literal: [comment]}]}}}],
    {returnDocument: 'after'}
  );
  if (!journal) throw 'Journal not found';

  return withStringIds(journal);
};

export const updateJournal = async (userId, journalId, details) => {
  const filter = ownedJournalFilter(userId, journalId);
  if (!details || typeof details !== 'object' || Array.isArray(details)) {
    throw 'Journal details must be an object';
  }

  const changes = {};
  if (details.title !== undefined) changes.title = checkString(details.title, 'journal title');
  if (details.description !== undefined) changes.description = checkDescription(details.description);
  if (Object.keys(changes).length === 0) throw 'Supply a title or description to update';

  const journalCollection = await journals();
  const journal = await journalCollection.findOneAndUpdate(
    filter, {$set: changes}, {returnDocument: 'after'}
  );
  if (!journal) throw 'Journal not found';

  return withStringIds(journal);
};

export const deleteJournal = async (userId, journalId) => {
  const filter = ownedJournalFilter(userId, journalId);
  const journalCollection = await journals();
  // Keep the parent record for pages and shares until their deletion rules are wired up.
  const result = await journalCollection.updateOne(filter, {$set: {deletedAt: new Date()}});
  if (!result.acknowledged) throw 'Could not delete journal';
  if (result.matchedCount === 0) throw 'Journal not found';

  return {deleted: true};
};
