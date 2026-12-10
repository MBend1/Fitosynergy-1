<!DOCTYPE HTML>
<html>

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ФитоСинергия</title>
    <link rel="stylesheet" href="css/database.css">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.6.0/css/all.min.css">
    <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@200..800&display=swap" rel="stylesheet">
</head>

<body>
    <?php include __DIR__ . '/page-parts/header.php'; ?>
    <main>
        <div class="system-cards">
            <div class="system-card" id="Database">
                <div id="shadow"><a href="/index.php">На главную</a>
                </div>
            </div>

            <div class="system-card" id="Bio-Database">
                <div id="shadow"><a href="/База активных веществ.php" style="width: 200px;">Активные вещества</a></div>
            </div>

            <div class="system-card" id="Constructs">
                <div id="shadow">
                    <a href="/Конструктор продкуции.php">Конструктор продукции</a>
                </div>
            </div>

            <div class="system-card" id="Products">
                <div id="shadow"><a href="/Готовая продукция.php" style="width: 200px;">Готовая продукция</a></div>
            </div>
        </div>
        <h2 class="section-title">База растений</h2>
        <section class="systems">
            <div class="add-plant-overlay">
                <div class="last-edit-card">
                    <h2>Последнее редактируемое</h2>
                    <div class="system-card" id="Mint-card-3">
                        <div id="shadow">
                            <h3>Иван Чай<h3>
                        </div>
                    </div>
                </div>
                <div class="add-card">
                    <a href="#" class="add-plant">
                        <i class="fa-solid fa-circle-plus"></i>
                        <p>Добавить растение</p>
                    </a>
                </div>
            </div>
            <div class="nav-menu">
                <div class="filter">
                    <button id="filter"><i class="fa-solid fa-sliders" style="padding-right: 10px;"></i>Фильтр</button>
                </div>
                <div class="search">
                    <input type="search" name="search" id="search" placeholder="Введите название растения">
                    <button id="search-button"><i class="fa-solid fa-magnifying-glass"
                            style="padding-right: 10px;"></i>Поиск</button>
                </div>
            </div>

            <div class="system-cards-overlay">
                <div id="system-cards">
                    <div class="product-card">
                        <div class="system-card" id="Mint-card">
                            <div id="shadow">
                                <h3>Мята<h3>
                            </div>
                        </div>
                    </div>
                    <div class="product-card">
                        <div class="system-card" id="Mint-card-1">
                            <div id="shadow">
                                <h3>Календула<h3>
                            </div>
                        </div>
                    </div>
                    <div class="product-card">
                        <div class="system-card" id="Mint-card-2">
                            <div id="shadow">
                                <h3>Мелисса<h3>
                            </div>
                        </div>
                    </div>
                    <div class="product-card">
                        <div class="system-card" id="Mint-card-3">
                            <div id="shadow">
                                <h3>Иван Чай<h3>
                            </div>
                        </div>
                    </div>
                    <div class="product-card">
                        <div class="system-card" id="Mint-card-4">
                            <div id="shadow">
                                <h3>Чабрец<h3>
                            </div>
                        </div>
                    </div>
                </div>

        </section>
    </main>
</body>