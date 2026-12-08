<?php

namespace Forum\Http\Requests;

use Closure;
use Forum\Forum;
use Forum\Models\Comment;
use Forum\Models\Thread;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreCommentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        foreach (['author', 'body'] as $field) {
            if (is_string($this->input($field))) {
                $this->merge([$field => trim($this->input($field))]);
            }
        }
    }

    /**
     * @return array{author: list<string>, body: list<string>, parent_id: list<mixed>}
     */
    public function rules(): array
    {
        /** @var Thread $thread */
        $thread = $this->route('thread');

        return [
            'author' => ['required', 'string', 'max:40'],
            'body' => ['required', 'string', 'max:2000'],
            'parent_id' => ['nullable', 'integer', Rule::exists(Comment::class, 'id')->where('thread_id', $thread->id)],
        ];
    }

    /**
     * Reject replies that would nest deeper than the forum allows.
     *
     * @return list<Closure(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($this->input('parent_id') === null || $validator->errors()->has('parent_id')) {
                    return;
                }

                $parentDepth = Comment::query()->whereKey($this->input('parent_id'))->value('depth');

                if ($parentDepth >= Forum::MAX_REPLY_DEPTH) {
                    $validator->errors()->add('parent_id', 'This conversation is nested as deeply as it goes. Reply further up the thread.');
                }
            },
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'author.required' => 'Add the name you want to post as.',
            'author.string' => 'Your name must be text.',
            'author.max' => 'Keep your name to 40 characters or fewer.',
            'body.required' => 'Write a comment before posting.',
            'body.string' => 'Your comment must be text.',
            'body.max' => 'Keep your comment to 2,000 characters or fewer.',
            'parent_id.integer' => 'Reply to a comment in this thread.',
            'parent_id.exists' => 'Reply to a comment in this thread.',
        ];
    }
}
