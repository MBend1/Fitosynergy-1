CREATE TABLE `dose_references` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`substance_id` integer NOT NULL,
	`min_mg` real NOT NULL,
	`max_mg` real NOT NULL,
	`standard_percent` real,
	`source` text DEFAULT 'demo' NOT NULL,
	`confidence` text DEFAULT 'low' NOT NULL,
	FOREIGN KEY (`substance_id`) REFERENCES `substances`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `plant_substances` (
	`plant_id` integer NOT NULL,
	`substance_id` integer NOT NULL,
	`content_percent` real NOT NULL,
	PRIMARY KEY(`plant_id`, `substance_id`),
	FOREIGN KEY (`plant_id`) REFERENCES `plants`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`substance_id`) REFERENCES `substances`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `plants` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`latin_name` text NOT NULL,
	`ru_name` text NOT NULL,
	`family` text,
	`description` text,
	`image_url` text
);
--> statement-breakpoint
CREATE TABLE `rules` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`type` text NOT NULL,
	`a_substance_id` integer NOT NULL,
	`b_substance_id` integer NOT NULL,
	`note` text NOT NULL,
	`source` text DEFAULT 'demo' NOT NULL,
	`confidence` text DEFAULT 'low' NOT NULL,
	FOREIGN KEY (`a_substance_id`) REFERENCES `substances`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`b_substance_id`) REFERENCES `substances`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `substance_effects` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`substance_id` integer NOT NULL,
	`name` text NOT NULL,
	`rank` text NOT NULL,
	FOREIGN KEY (`substance_id`) REFERENCES `substances`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `substances` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`substance_class` text,
	`cas_number` text,
	`description` text
);
