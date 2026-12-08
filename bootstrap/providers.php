<?php

use App\Providers\AppServiceProvider;
use App\Providers\SlipstreamServiceProvider;
use Forum\Providers\ForumServiceProvider;

return [
    AppServiceProvider::class,
    SlipstreamServiceProvider::class,
    ForumServiceProvider::class,
];
