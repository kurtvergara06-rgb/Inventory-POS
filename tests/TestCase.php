<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Laravel\Fortify\Features;

abstract class TestCase extends BaseTestCase
{
    public function createApplication()
    {
        $app = parent::createApplication();
        $config = $app->make('config');
        $connection = $config->get('database.default');
        $database = $config->get("database.connections.{$connection}.database");
        $url = $config->get("database.connections.{$connection}.url");

        if (! $app->environment('testing') || ! empty($url) ||
            ! (($connection === 'sqlite' && $database === ':memory:') ||
                ($connection === 'pgsql' && $database === 'inventory_pos_testing'))) {
            throw new \RuntimeException('Unsafe test database configuration. Use SQLite memory or inventory_pos_testing PostgreSQL only.');
        }

        return $app;
    }

    protected function skipUnlessFortifyHas(string $feature, ?string $message = null): void
    {
        if (! Features::enabled($feature)) {
            $this->markTestSkipped($message ?? "Fortify feature [{$feature}] is not enabled.");
        }
    }
}
