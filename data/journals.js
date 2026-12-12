import {journals, users} from '../config/mongoCollections.js';
import {ObjectId} from 'mongodb';
import {checkId, checkString} from '../helpers.js';

//merge with other methods
export const createJournal = async (title, userId) => {
  title = checkString(title, 'title');
  userId = checkId(userId, 'user id');
  const userCollection = await users();
  const user = await userCollection.findOne({_id: new ObjectId(userId)});
  if (!user) throw 'User not found';

  const newJournal = {
    name: title,
    userId: user._id,
    comments: {}
  };

  const journalCollection = await journals();
  const insertResult = await journalCollection.insertOne(newJournal);

  let newId = insertResult.insertedId.toString();
  return newId;
};

//merge with other methods
export const getJournalById = async (id) => {
  id = checkId(id, 'journal id');

  const journalCollection = await journals();
  const journal = await journalCollection.findOne({_id: new ObjectId(id)});
  if (!journal) throw 'No journal id';

  journal._id = journal._id.toString();
  return journal;
};

export const addComment = async (journalId, userId, comment) => {
  journalId = checkId(journalId, 'journal id');
  userId = checkId(userId, 'user id');
  comment = checkString(comment, 'comment');

  const userCollection = await users();
  const author = await userCollection.findOne(
    {_id: new ObjectId(userId)},
    {projection: {username: 1}}
  );
  if (!author) throw 'User is not found';

  let date = new Date();
  let day = String(date.getDate()).padStart(2, '0');
  let month = String(date.getMonth() + 1).padStart(2, '0');
  let year = date.getFullYear();
  let min = String(date.getMinutes()).padStart(2, '0');
  let hour = String(date.getHours()).padStart(2, '0');
  let time = hour >= 12 ? "PM" : "AM";
  hour = hour % 12;
  hour = hour ? hour : 12;
  hour = String(hour).padStart(2, '0');
  let currentDate = month + '/' + day + '/' + year + ' ' + hour + ':' + min + time;

  const newComment = {
    _id: new ObjectId(),
    author: author.username,
    text: comment,
    createdAt: currentDate
  };

  const journalCollection = await journals();
  const journal = await journalCollection.findOne({_id: new ObjectId(journalId)});
  if (!journal) throw 'No journal with that id';

  const updateComment = await journalCollection.updateOne(
    {_id: new ObjectId(journalId)},
    {$set: {[`comments.${newComment._id.toString()}`]: newComment}}
  );

  if (!updateComment.acknowledged) throw 'Could not add comment';
  
  return await newComment;
};