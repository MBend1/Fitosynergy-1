-- Нормы, установленные нормативными документами для веществ.
-- Фундамент автоподстановки дозировок в форме добавления растения:
-- пользователь выбирает вещество и документ — диапазон мг берётся отсюда.

CREATE TABLE IF NOT EXISTS `regulation_limits` (
	`regulation_id` integer NOT NULL,
	`substance_id` integer NOT NULL,
	`min_mg` real NOT NULL,
	`max_mg` real NOT NULL,
	`standard_percent` real,
	`article` text,
	`note` text,
	PRIMARY KEY (`regulation_id`, `substance_id`),
	FOREIGN KEY (`regulation_id`) REFERENCES `regulations`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`substance_id`) REFERENCES `substances`(`id`) ON UPDATE no action ON DELETE cascade
);
