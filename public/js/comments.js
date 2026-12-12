(function ($) {
  if (!$) return;

  const commentForm = $('#comment-form');
  const commentsContainer = $('#comments-container');
  const commentInput = $('#comment');
  const commentError = $('#comment-client-error');
  const submitButton = commentForm.find('button[type="submit"]');

  commentForm.on('submit', function (event) {
    event.preventDefault();
    if (submitButton.prop('disabled')) return;
    commentError.prop('hidden', true);
    submitButton.prop('disabled', true);

    const comment = commentInput.val();
    const requestConfig = {
      method: 'POST',
      url: `${commentForm.attr('action')}/complete`,
      contentType: 'application/json',
      data: JSON.stringify({comment})
    };

    $.ajax(requestConfig).done(
      function (responseMessage) {
        commentsContainer.html(responseMessage);
        commentInput.val('');
        commentInput.focus();
      }
    ).fail(function (response) {
      const message = response.responseJSON?.error || 'Could not add comment. Try again.';
      commentError.text(message).prop('hidden', false);
    }).always(function () {
      submitButton.prop('disabled', false);
    });
  });
})(window.jQuery);
