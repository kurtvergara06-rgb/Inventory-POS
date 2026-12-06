<?php

namespace Tests\Unit;

use Illuminate\Contracts\Console\Kernel as ConsoleKernel;
use Illuminate\Contracts\Http\Kernel as HttpKernel;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\PreserveGlobalState;
use PHPUnit\Framework\Attributes\RunInSeparateProcess;
use PHPUnit\Framework\TestCase;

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
    #[RunInSeparateProcess]
    #[PreserveGlobalState(false)]
    public function test_kernels_resolve_before_configuration_is_loaded(string $contract): void
    {
        $application = require dirname(__DIR__, 2).'/bootstrap/app.php';

        $this->assertFalse($application->bound('config'));
        $this->assertInstanceOf($contract, $application->make($contract));
        $this->assertFalse($application->bound('config'));
    }
}
