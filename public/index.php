<!DOCTYPE HTML>
<html>

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ФитоСинергия</title>
    <link rel="stylesheet" href="css/index.css">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.6.0/css/all.min.css">
    <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@200..800&display=swap" rel="stylesheet">
</head>

<body>
    <?php include __DIR__ . '/page-parts/header.php'; ?>
    <main>
        <section class="hero">
            <div class="hero-header">
                <h1 class="title">ФитоСинергия</h1>
                <p class="subtitle">
                    модульная цифровая система управления растениеводством
                </p>
            </div>

            <div class="stats">
                <div class="stat-card">
                    <p class="stat-title">Кол-во растений</p>
                    <p class="stat-value">43</p>
                </div>

                <div class="stat-card">
                    <p class="stat-title">Кол-во активных веществ</p>
                    <p class="stat-value">517</p>
                </div>

                <div class="stat-card">
                    <p class="stat-title">Кол-во разработок</p>
                    <p class="stat-value">2310</p>
                </div>

                <div class="stat-card">
                    <p class="stat-title">Кол-во продукции</p>
                    <p class="stat-value">126</p>
                </div>
            </div>

        </section>
        <h2 class="section-title">Разделы системы</h2>
        <section class="systems">


            <div class="system-cards">
                <div class="system-card" id="Database">
                    <div id="shadow"><a href="/Базы растений.php">Растения</a>
                    </div>
                </div>

                <div class="system-card" id="Bio-Database">
                    <div id="shadow"><a href="/База активных веществ.php" style="width: 200px;">Активные вещества</a></div>
                </div>

                <div class="system-card" id="Constructs">
                    <div id="shadow"><a href="/Конструктор продкуции.php">Конструктор
                            рецептур</a></div>
                </div>

                <div class="system-card" id="Products">
                    <div id="shadow"><a href="/Готовая продукция.php" style="width: 200px;">Готовая продукция</a></div>
                </div>
            </div>
            <section class="quick-access">
                <h2>Быстрый доступ</h2>

                <div class="quick-buttons">
                    <button>+ Добавить растение</button>
                    <button>+ Создать продукт</button>
                    <button>+ Импортировать данные</button>
                </div>
            </section>
        </section>

        <section class="developments">
            <div class="left-column">
                <h2>Последние разработки</h2>

                <div class="product-card">
                    <div class="system-card" id="Mint-card">
                        <div id="shadow">
                            <h3>Мята<h3>
                        </div>
                    </div>

                    <div class="substances">
                        <h4>Активные вещества</h4>
                        <ul>
                            <li>Ментол</li>
                            <li>Цитраль</li>
                            <li>Розмариновая кислота</li>
                        </ul>
                    </div>

                    <button class="edit-btn">Редактировать</button>
                    <div class="choice-menu">

                        <button class="past">
                            <p class="note">«</p>Предыдущая комбинация
                        </button>
                        <button class="next">Следущая комбинация<p class="note">»</p></button>

                    </div>
                    <button class="check-all">
                        <p>Просмотреть всё</p>
                    </button>
                </div>
            </div>

            <div class="right-column">
                <h2>Аналитика системы</h2>
                <div class="analytics">
                    <div class="analytics-block">
                        <h3>Самые используемые растения:</h3>
                        <ol>
                            <li>Куркума длинная</li>
                            <li>Солодка голая</li>
                            <li>Мята перечная</li>
                        </ol>
                    </div>

                    <div class="analytics-block">
                        <h3>Самые перспективные комбинации:</h3>
                        <ul>
                            <li>Куркума + Перец</li>
                            <li>Женьшень + Родиола</li>
                        </ul>
                    </div>
                </div>
            </div>

        </section>

        <section class="operations">
            <h2>Последние операции</h2>

            <div class="operations-list">
                <a href="#" class="operation-item">
                    Добавлено растение: Шалфей лекарственный
                </a>

                <a href="#" class="operation-item">
                    Создана разработка: Мята
                </a>

                <a href="#" class="operation-item">
                    Добавлена готовая продукция
                </a>
            </div>
        </section>
    </main>
</body>

</html>