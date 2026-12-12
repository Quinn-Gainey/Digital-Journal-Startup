const commentForm = document.getElementById('comment-form');

if (commentForm) {
  const input = document.getElementById('comment');
  const feedback = document.getElementById('comment-error');
  const comments = document.getElementById('comments-container');
  const submit = commentForm.querySelector('button[type="submit"]');

  commentForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    feedback.hidden = true;
    submit.disabled = true;

    try {
      const response = await fetch(commentForm.action, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({comment: input.value}),
        redirect: 'error'
      });
      if (!response.ok) {
        const details = response.headers.get('content-type')?.includes('application/json')
          ? await response.json()
          : {};
        throw new Error(details.error || 'Could not add comment. Try again.');
      }

      // This fragment is rendered by the server with Handlebars escaping comment text.
      comments.innerHTML = await response.text();
      commentForm.reset();
      input.focus();
    } catch (error) {
      feedback.textContent = error instanceof TypeError ? 'Could not add comment. Try again.' : error.message;
      feedback.hidden = false;
    } finally {
      submit.disabled = false;
    }
  });
}
