# Digital Journal

Digital Journal is a CS 546 Web Programming project by Katherine Espinoza, Samee Chandra, Quinn Gainey, and Josephine Choong. Users can create private or public journal books, manage them from their library, and comment on public journals shared by link.

## Run locally

1. Install Node.js 24 LTS and MongoDB Community Server.
2. Start MongoDB. The app connects to `mongodb://localhost:27017/` and uses the `Digital_Journal` database.
3. Open a terminal in the project folder containing `package.json` and run:

   ```sh
   npm install --no-package-lock
   npm start
   ```

4. Open [localhost:3000](http://localhost:3000). Create an account to add your own test data. This branch starts with an empty database on a fresh MongoDB installation.

Keep the app running while you use it. To stop it, press **Ctrl+C** in that terminal. If the home page opens but sign-in or journal actions fail, check that MongoDB is running on port 27017. If npm start reports that port 3000 is already in use, stop the other local server before starting this one.

## Test the main workflow

1. Create an account, sign in, and choose **Journals → Create a journal**. Leave visibility set to **Private**.
2. Open the journal, use **Edit journal** to change its title or description, then sign out and back in to confirm the saved changes.
3. Create a separate journal with visibility set to **Public**. Open its journal page and copy the URL from the address bar.
4. Sign in with a second account in a private window and open that URL. Post a comment and verify it appears without a page reload. Open the private journal's URL from the second account to check that it stays private.

## Data and access

The Express app renders Handlebars views and stores data in MongoDB. The `users` collection stores accounts and bcrypt password hashes. The `journals` collection stores each book's owner, title, description, visibility, and comments. Owners can manage their journals. Signed-in readers can open public journal links and leave comments. A link using `localhost` is accessible only on the computer running the app.

For the page editor, journal visibility changes, and owner comment deletion, see the [journal pages branch documentation](https://github.com/kespino1/Digital-Journal-Startup/blob/katherine-journal-pages/README.md).
