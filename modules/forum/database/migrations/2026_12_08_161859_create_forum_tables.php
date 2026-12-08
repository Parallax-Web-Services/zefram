<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('forum_threads', function (Blueprint $table): void {
            $table->id();
            $table->string('session_id', 40)->index();
            $table->string('author', 40);
            $table->string('title', 120);
            $table->text('body');
            $table->timestamps();
            $table->index('updated_at');
        });

        Schema::create('forum_comments', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('thread_id')->constrained('forum_threads')->cascadeOnDelete();
            $table->foreignId('parent_id')->nullable()->constrained('forum_comments')->cascadeOnDelete();
            $table->unsignedTinyInteger('depth')->default(0);
            $table->string('session_id', 40)->index();
            $table->string('author', 40);
            $table->text('body');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('forum_comments');
        Schema::dropIfExists('forum_threads');
    }
};
