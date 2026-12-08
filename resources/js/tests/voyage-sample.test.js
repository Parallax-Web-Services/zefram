import assert from 'node:assert/strict';
import test from 'node:test';
import { transform } from 'sucrase';
import { missions, replyIds, starterName, starterSource } from '../voyage-sample.js';

const compile = (source) => transform(source, { transforms: ['jsx'], jsxRuntime: 'classic', production: true }).code;

test('every mission starts from code that appears exactly once in the starter', () => {
    for (const mission of missions) {
        assert.equal(starterSource.split(mission.find).length - 1, 1, mission.id);
    }

    assert.ok(starterSource.includes(`const forumName = '${starterName}';`));
});

test('the starter and the completed tour both compile to an App component', () => {
    const completed = missions.reduce((source, mission) => source.replace(mission.find, mission.replacement), starterSource);

    for (const source of [starterSource, completed]) {
        const App = new Function('React', 'Slipstream', `${compile(source)}\nreturn App;`)({}, {});
        assert.equal(typeof App, 'function');
    }

    assert.match(completed, /<Comment key=\{reply\.id\} comment=\{reply\} onReply=\{onReply\} \/>/);
});

test('reply ids include nested replies but not top-level comments', () => {
    const threads = [{
        comments: [
            { id: 1, replies: [{ id: 2, replies: [{ id: 3, replies: [] }] }] },
            { id: 4, replies: [] },
        ],
    }, { comments: [] }, {}];

    assert.deepEqual(replyIds(threads), ['2', '3']);
    assert.deepEqual(replyIds(null), []);
});
