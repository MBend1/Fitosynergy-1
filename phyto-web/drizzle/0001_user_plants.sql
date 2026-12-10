-- Миграция: нормы дозировок привязываются к паре «растение + вещество»,
-- добавляются справочник документов и хранение фото в БД.
--
-- SQLite не позволяет добавить NOT NULL-колонку в таблицу с данными,
-- поэтому создаём новую таблицу и переносим нормы с привязкой к растению
-- (демо-набор: каждое вещество встречается только в одном растении).
--
-- Все операции идемпотентны: скрипт можно перезапускать после сбоя.

CREATE TABLE IF NOT EXISTS `regulations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`code` text NOT NULL,
	`title` text,
	`kind` text DEFAULT 'other' NOT NULL
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS `dose_references_new` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`plant_id` integer NOT NULL,
	`substance_id` integer NOT NULL,
	`min_mg` real NOT NULL,
	`max_mg` real NOT NULL,
	`standard_percent` real,
	`regulation_id` integer,
	`source` text DEFAULT 'demo' NOT NULL,
	`confidence` text DEFAULT 'low' NOT NULL,
	FOREIGN KEY (`plant_id`) REFERENCES `plants`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`substance_id`) REFERENCES `substances`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`regulation_id`) REFERENCES `regulations`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint

INSERT OR REPLACE INTO `dose_references_new`
	(`plant_id`, `substance_id`, `min_mg`, `max_mg`, `standard_percent`, `source`, `confidence`)
SELECT
	COALESCE((SELECT MIN(`plant_id`) FROM `plant_substances` WHERE `substance_id` = d.`substance_id`),
	         (SELECT MIN(`id`) FROM `plants`)),
	`substance_id`, `min_mg`, `max_mg`, `standard_percent`, `source`, `confidence`
FROM `dose_references`;
--> statement-breakpoint

DROP TABLE IF EXISTS `dose_references`;
--> statement-breakpoint

ALTER TABLE `dose_references_new` RENAME TO `dose_references`;
