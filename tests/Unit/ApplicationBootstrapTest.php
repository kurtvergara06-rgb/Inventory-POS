<?php

namespace Tests\Unit;

use Illuminate\Contracts\Console\Kernel as ConsoleKernel;
use Illuminate\Contracts\Http\Kernel as HttpKernel;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Process\Process;

class ApplicationBootstrapTest extends TestCase
{
    /** @return array<string, array{class-string}> */
    public static function kernelContracts(): array
    {
        return [
            'Artisan and Wayfinder' => [ConsoleKernel::class],
            'HTTP requests' => [HttpKernel::class],
        ];
    }

    #[DataProvider('kernelContracts')]
    public function test_kernels_resolve_before_configuration_is_loaded(string $contract): void
    {
        $basePath = dirname(__DIR__, 2);
        $script = <<<'PHP'
            require $argv[1].'/vendor/autoload.php';
            $application = require $argv[1].'/bootstrap/app.php';
            $contract = $argv[2];

            if ($application->bound('config')) {
                throw new RuntimeException('Configuration was loaded before kernel resolution.');
            }

            $kernel = $application->make($contract);
            if (! ($kernel instanceof $contract)) {
                throw new RuntimeException('The expected kernel was not resolved.');
            }

            if ($application->bound('config')) {
                throw new RuntimeException('Kernel resolution loaded configuration too early.');
            }

            echo "Kernel resolved before configuration.\n";
            PHP;

        // Load the application in a fresh PHP process without PHPUnit's isolation wrapper.
        $process = new Process([PHP_BINARY, '-r', $script, $basePath, $contract], $basePath);
        $process->setTimeout(30);
        $process->run();

        $this->assertSame(0, $process->getExitCode(), $process->getErrorOutput().$process->getOutput());
        $this->assertSame("Kernel resolved before configuration.\n", $process->getOutput());
    }
}
