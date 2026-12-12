(function ($) {
  const commentForm = $('#comment-form');
  const commentsContainer = $('#comments-container');
  const commentInput = $('#comment');
  const commentError = $('#comment-client-error');

  commentForm.on('submit', function (event) {
    event.preventDefault();
    commentError.prop('hidden', true);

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
    );
  });
})(window.jQuery);