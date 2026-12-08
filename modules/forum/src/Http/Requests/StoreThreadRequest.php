<?php

namespace Forum\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreThreadRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        foreach (['author', 'title', 'body'] as $field) {
            if (is_string($this->input($field))) {
                $this->merge([$field => trim($this->input($field))]);
            }
        }
    }

    /**
     * @return array{author: list<string>, title: list<string>, body: list<string>}
     */
    public function rules(): array
    {
        return [
            'author' => ['required', 'string', 'max:40'],
            'title' => ['required', 'string', 'max:120'],
            'body' => ['required', 'string', 'max:5000'],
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
            'title.required' => 'Give your thread a title.',
            'title.string' => 'Your thread title must be text.',
            'title.max' => 'Keep your thread title to 120 characters or fewer.',
            'body.required' => 'Write something to start the conversation.',
            'body.string' => 'Your post must be text.',
            'body.max' => 'Keep your post to 5,000 characters or fewer.',
        ];
    }
}
