<?php

namespace Tests\Feature;

use Illuminate\Filesystem\Filesystem;
use Illuminate\Foundation\DevCommands;
use Laravel\Pail\PailServiceProvider;
use Symfony\Component\Process\Process;
use Tests\TestCase;

class ApertureCliTest extends TestCase
{
    public function test_dev_runs_one_aperture_server_alongside_the_existing_processes(): void
    {
        $commands = DevCommands::commands();
        $servers = array_values(array_filter($commands, fn (array $command) => $command['name'] === 'server'));

        $this->assertCount(1, $servers);
        $this->assertSame(PHP_OS_FAMILY === 'Windows' ? 'aperture.cmd serve' : './aperture serve', $servers[0]['command']);
        $names = array_column($commands, 'name');
        $this->assertContains('queue', $names);
        $this->assertContains('vite', $names);
        if (function_exists('pcntl_fork') && $this->app->providerIsLoaded(PailServiceProvider::class)) {
            $this->assertContains('logs', $names);
        }
    }

    public function test_serve_uses_this_project_and_passes_through_the_native_exit_code(): void
    {
        $files = new Filesystem;
        $dir = sys_get_temp_dir().'/zefram aperture '.bin2hex(random_bytes(8));
        $files->makeDirectory($dir);
        try {
            $stub = $dir.'/test server';
            $files->put($stub, <<<'SH'
#!/bin/sh
printf '%s\n' "$@"
exit 23
SH);
            chmod($stub, 0700);
            $process = new Process([base_path('aperture'), 'serve', '--port', '9000'], $dir, ['APERTURE_BIN' => $stub]);
            $this->assertSame(23, $process->run(), $process->getErrorOutput());
            $this->assertSame(['serve', '--laravel', realpath(base_path()), '--port', '9000'], explode("\n", trim($process->getOutput())));
        } finally {
            $files->deleteDirectory($dir);
        }
    }

    public function test_status_uses_the_composer_launcher_without_starting_a_server(): void
    {
        $process = new Process([base_path('aperture'), 'status', '--admin-port', '9001'], base_path(), ['APERTURE_BIN' => '/bin/echo']);
        $this->assertSame(0, $process->run(), $process->getErrorOutput());
        $this->assertSame('status --admin-port 9001', trim($process->getOutput()));
    }

    public function test_a_fresh_checkout_explains_how_to_install_the_cli(): void
    {
        $files = new Filesystem;
        $dir = sys_get_temp_dir().'/zefram-aperture-'.bin2hex(random_bytes(8));
        $files->makeDirectory($dir);
        try {
            $files->copy(base_path('aperture'), $dir.'/aperture');
            $process = new Process(['sh', $dir.'/aperture', 'serve'], $dir);
            $this->assertSame(1, $process->run());
            $this->assertStringContainsString('composer install', $process->getErrorOutput());
        } finally {
            $files->deleteDirectory($dir);
        }
    }
}
