export const tourVersion = 1;

export const starterName = 'My forum';

export const starterSource = `function Comment({ comment, onReply }) {
  const { Button, Textarea } = Slipstream;
  const [replying, setReplying] = React.useState(false);
  const [body, setBody] = React.useState('');

  function sendReply(event) {
    event.preventDefault();
    onReply({ parentId: comment.id, body });
    setBody('');
    setReplying(false);
  }

  return (
    <li data-voyage-comment={comment.id} className="space-y-2">
      <p className="text-xs font-medium text-brand-light">{comment.author}</p>
      <p className="whitespace-pre-line text-sm text-content">{comment.body}</p>
      <button type="button" onClick={() => setReplying(!replying)}
        className="text-xs text-brand-light hover:text-content">
        Reply
      </button>
      {replying && (
        <form onSubmit={sendReply} className="space-y-2">
          <Textarea aria-label={'Reply to ' + comment.author} rows={2}
            value={body} onChange={(event) => setBody(event.target.value)} />
          <Button type="submit">Post reply</Button>
        </form>
      )}
      <ul className="space-y-3 border-l border-brand-border/40 pl-4">
        {/* Render replies here. */}
      </ul>
    </li>
  );
}

function App({ threads, onPost, onReply, error }) {
  const forumName = 'My forum';
  const yourName = 'Guest';
  const { Button, Input, Textarea, Card } = Slipstream;
  const [title, setTitle] = React.useState('');
  const [body, setBody] = React.useState('');
  const [comment, setComment] = React.useState('');
  const [openId, setOpenId] = React.useState(null);
  const thread = threads.find((candidate) => candidate.id === openId);

  function postThread(event) {
    event.preventDefault();
    // Add onPost({ title, body, author: yourName }) here.
  }

  function replyInThread(reply) {
    onReply({ ...reply, threadId: thread.id, author: yourName });
  }

  function postComment(event) {
    event.preventDefault();
    replyInThread({ parentId: null, body: comment });
    setComment('');
  }

  return (
    <div className="mx-auto max-w-xl p-6 sm:p-8">
      <p className="mb-3 text-xs font-semibold tracking-widest text-brand-light">
        YOUR FORUM
      </p>
      <h1 className="mb-6 text-3xl font-semibold tracking-tight text-content">
        {forumName}
      </h1>
      {error && <p role="alert" className="mb-4 text-sm text-rose-300">{error}</p>}

      {thread ? (
        <div className="space-y-5">
          <button type="button" onClick={() => setOpenId(null)}
            className="text-sm text-brand-light">← All threads</button>
          <Card>
            <h2 className="text-xl font-semibold text-content">{thread.title}</h2>
            <p className="mt-1 text-xs text-brand-light">{thread.author}</p>
            <p className="mt-3 whitespace-pre-line text-sm text-content">{thread.body}</p>
          </Card>
          <form onSubmit={postComment} className="space-y-2">
            <Textarea aria-label="Your comment" rows={2} value={comment}
              onChange={(event) => setComment(event.target.value)} />
            <Button type="submit">Comment</Button>
          </form>
          <ul className="space-y-4">
            {thread.comments.map((item) => (
              <Comment key={item.id} comment={item} onReply={replyInThread} />
            ))}
          </ul>
        </div>
      ) : (
        <div className="space-y-5">
          <Card>
            <form onSubmit={postThread} className="space-y-3">
              <Input aria-label="Thread title" value={title} placeholder="Thread title"
                onChange={(event) => setTitle(event.target.value)} />
              <Textarea aria-label="Thread post" value={body} placeholder="Say something"
                onChange={(event) => setBody(event.target.value)} />
              <Button type="submit" className="w-full">Post thread</Button>
            </form>
          </Card>
          <p data-voyage-count={threads.length} className="text-sm text-content-muted">
            Threads: {threads.length}
          </p>
          <ul className="space-y-3">
            {threads.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => setOpenId(item.id)}
                  className="w-full rounded-lg border border-brand-border/40 p-4 text-left">
                  <span className="block font-semibold text-content">{item.title}</span>
                  <span className="text-xs text-content-muted">
                    {item.author} · {item.commentCount} comments
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}`;

export const missions = [
    {
        id: 'name',
        title: 'Name your forum',
        description: 'Give the forum a name people will see.',
        why: 'forumName is a JavaScript value. React displays it where the page uses {forumName}. Changing that value changes the heading.',
        find: "const forumName = 'My forum';",
        replacement: "const forumName = 'Launch Lounge';",
        check: 'Your new name appears at the top of the live preview. Choose any name you like.',
        hint: "Edit the words between the quotes and keep the semicolon. yourName, on the next line, is the name your posts use; change it too if you like. If a name contains an apostrophe, use double quotes: const forumName = \"Sean's forum\";",
        concepts: ['JavaScript values', 'JSX'],
    },
    {
        id: 'post',
        title: 'Post the first thread',
        description: 'Make the form start a thread.',
        why: 'The form already keeps what you type in title and body. Calling onPost sends them, with your name, to Zefram to validate and store. Clearing the fields afterwards readies the form for the next thread.',
        find: '// Add onPost({ title, body, author: yourName }) here.',
        replacement: `onPost({ title, body, author: yourName });
    setTitle('');
    setBody('');`,
        check: 'Type a title and a post in the preview, then press Post thread. The thread count goes up and your thread joins the list. Optional: post with an empty title to see validation.',
        hint: 'Replace the comment inside postThread, just after event.preventDefault(). JS stores threads in your browser; PHP sends them to Laravel and SQLite. Open your thread afterwards: the comment form already works.',
        concepts: ['Form events', 'Validation', 'Storage'],
    },
    {
        id: 'replies',
        title: 'Render replies inside replies',
        description: 'Show the conversation as a tree.',
        why: 'Each comment carries its own replies array, and each reply can have replies too. Rendering Comment inside Comment is recursion: one component draws the whole tree, however deep it goes. key gives React a stable identity for each reply.',
        find: '{/* Render replies here. */}',
        replacement: `{comment.replies.map((reply) => (
  <Comment key={reply.id} comment={reply} onReply={onReply} />
))}`,
        check: 'Open your thread and post a comment. Press Reply on it and post a reply. Your reply appears indented under the comment, and you can reply to the reply.',
        hint: 'Replace the whole JSX comment, including its braces, inside the <ul> at the bottom of Comment. Before this step, replies save but stay hidden; after it, every level shows. The forum allows three levels of replies below a comment.',
        concepts: ['Components', 'Recursion', 'React keys'],
    },
];

/**
 * Ids of every comment that is a reply to another comment, at any depth.
 */
export function replyIds(threads) {
    const ids = [];
    const visit = (comments, isReply) => {
        for (const comment of Array.isArray(comments) ? comments : []) {
            if (isReply) ids.push(String(comment.id));
            visit(comment.replies, true);
        }
    };

    for (const thread of Array.isArray(threads) ? threads : []) {
        visit(thread.comments, false);
    }

    return ids;
}
