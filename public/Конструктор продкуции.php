<!DOCTYPE HTML>
<html>

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ФитоСинергия</title>
    <link rel="stylesheet" href="css/create.css">
    <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@200..800&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.6.0/css/all.min.css">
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
                    <a href="/Базы растений.php">База растений</a>
                </div>
            </div>

            <div class="system-card" id="Products">
                <div id="shadow"><a href="/Готовая продукция.php" style="width: 200px;">Готовая продукция</a></div>
            </div>
        </div>
        <h2 class="section-title">Конструктор продукции</h2>
        <section class="systems">
            <div class="create-window">
                <div class="left-window">
                    <h2 id="heading">Содержимое</h2>
                    <div class="cards-showcase">
                        <h2>Растения</h2>
                        <div class="view">
                            <div class="product-card">
                                <div class="system-card" id="Mint-card">
                                    <div id="shadow">
                                        <h3>Мята<h3>
                                    </div>
                                </div>
                            </div>
                            <div class="plus" style="font-size: 2rem; align-self:center;">+</div>
                            <div class="product-card">
                                <div class="system-card" id="Mint-card-2">
                                    <div id="shadow">
                                        <h3>Мелисса<h3>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="edit-showcase">
                            <button class="remove-plant"><img src="/index-image/line.png" alt=""
                                    style="width: 15px; height: 15px;">Убрать</button>
                            <button class="add-plant">+ Добавить</button>
                        </div>
                    </div>
                    <div class="buttons-menu">
                        <button class="arrow">«</button>
                        <div class="choice-menu">
                            <button class="active-sub">Активные вещества</button>
                            <button class="active-sub-1">Дозировка</button>
                            <button class="active-sub-1">Синергия и совместимость</button>
                            <button class="active-sub-1">Безопасность</button>
                            <button class="active-sub-1">Технологические параметры</button>
                        </div>
                        <button class="arrow">»</button>
                    </div>

                    <section class="choice-window">
                        <div class="main-info">
                            <div class="main-header">
                                <div class="nametag">
                                    <button class="show-all-plants"><i class="fa-solid fa-bars"></i></button>
                                    <div class="plant-switch">
                                        <i class="fa-solid fa-arrow-left-long arrow"></i>
                                        <h2 id="nametag">Мята</h2>
                                        <i class="fa-solid fa-arrow-right-long arrow"></i>
                                    </div>
                                    <div class="concentr">
                                        <select name="options" id="options">
                                            <option value="1">Экстракт</option>
                                            <option value="2">Мл</option>
                                            <option value="3">ME</option>
                                        </select>
                                        <input type="number" id="number">
                                        <p style="font-size: 1.38rem;">:</p>
                                        <input type="number" id="number">
                                        <p style="font-size: 1rem;">Кол-во</p>
                                        <input type="number" id="number" style="width: 100px;">
                                        <select name="options" id="options">
                                            <option value="1">Мг</option>
                                            <option value="2">Мл</option>
                                            <option value="3">ME</option>
                                        </select>
                                    </div>
                                    <button class="autosort-button">Автоматически сбалансировать формулу</button>
                                </div>
                                <button class="end-product">Перейти к продукту<i
                                        class="fa-solid fa-prescription-bottle-medical"></i></button>
                            </div>
                            <div class="choice-sub">
                                <div class="substances">
                                    <div class="conclusion"><button class="conclusion-btn">Итог по растению</button>
                                    </div>
                                    <div class="sub-nav">
                                        <div class="sub-name">
                                            <h3>Наименование</h3>
                                        </div>
                                        <div class="sub-choice">
                                            <button class="sub-c-button" id="m">Фармакологическое действие</button>
                                            <p style="font-weight: 100; font-size: 2rem;">|</p>
                                            <button class="sub-c-button">Основной эффект</button>
                                            <p style="font-weight: 100; font-size: 2rem;">|</p>
                                            <button class="sub-c-button">Противопоказания</button>
                                            <p style="font-weight: 100; font-size: 2rem;">|</p>
                                            <button class="sub-c-button">Итог</button>
                                        </div>
                                        <div class="sub-recomend">
                                            <p>Рекомендуемая дозировка
                                            <p style="font-size: 2rem; width: 5px; font-weight: 100;">|</p>Итоговая
                                            дозировка</p>
                                        </div>
                                    </div>
                                    <div class="main-sub-content">
                                        <div class="sub-name-list">
                                            <p
                                                style="border: 1px solid #252525; border-left: none; border-right: none; border-top: none; font-size: 1.5rem; margin: 0; padding-bottom: 10px;">
                                                Ментол</p>
                                            <p style="font-style: italic; font-size: 1rem; margin: 0;"><i
                                                    class="fa-regular fa-circle-check" style="color: green;"></i>
                                                Ключевой</p>
                                        </div>
                                        <div class="choice-list">
                                            <div class="nametag-choice">
                                                <div class="effects-name">
                                                    <h3 style="font-style: italic; text-align: center;"
                                                        id="effects-name"><i class="fa-solid fa-heart-circle-check"
                                                            style="color: green;"></i> Основные эффекты</h3>
                                                    <h3 style="font-style: italic; text-align: center;"
                                                        id="effects-name"><i class="fa-solid fa-heart-circle-plus"
                                                            style="color: orange;"></i> Дополнительные эффекты</h3>
                                                </div>
                                                <div class="main-effects-content">
                                                    <div class="main-effects">
                                                        <ul style="">
                                                            <li><i class="fa-regular fa-circle"
                                                                    style="color: green;"></i> Местнораздражающее и
                                                                отвлекающее</li>
                                                            <li><i class="fa-regular fa-circle"
                                                                    style="color: green;"></i> Рефлекторное
                                                                сосудорасширяющее</li>
                                                            <li><i class="fa-regular fa-circle"
                                                                    style="color: green;"></i> Успокаивающее
                                                                (рефлекторное / лёгкое седативное)</li>
                                                        </ul>
                                                    </div>
                                                    <div class="additional-effects">
                                                        <ul style="">
                                                            <li><i class="fa-regular fa-circle"
                                                                    style="color: orange;"></i> Местноанестезирующее
                                                                (слабое)</li>
                                                            <li><i class="fa-regular fa-circle"
                                                                    style="color: orange;"></i> Антисептическое</li>
                                                        </ul>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="recomend-list">
                                            <div class="nametag-recomend">
                                                <p
                                                    style="list-style-type: none; font-size: 1rem; margin: 0; text-align: center;">
                                                    50–150 мг / порция
                                                </p>
                                                <p
                                                    style="font-style: italic; font-size: 1rem; margin: 0; text-align: center;">
                                                    Стандарт 5%
                                                </p>
                                            </div>
                                            <div class="nametag-dose" style="">
                                                <p style="list-style-type: none; font-size: 1rem; margin: 0;">60мг</p>
                                                <p style="font-style: italic; font-size: 1rem; margin: 0;"><i
                                                        class="fa-solid fa-check" style="color: green;"></i> Соответсует
                                                    норме
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                    <span class="otrezok">
                                    </span>
                                    <div class="main-sub-content">
                                        <div class="sub-name-list">
                                            <p
                                                style="border: 1px solid #252525; border-left: none; border-right: none; border-top: none; font-size: 1.5rem; margin: 0; padding-bottom: 10px;">
                                                Олеаноловая кислота</p>
                                            <p style="font-style: italic; font-size: 1rem; margin: 0;"><i
                                                    class="fa-solid fa-circle-plus" style="color: orange;"></i>
                                                Дополнительный
                                            </p>
                                        </div>
                                        <div class="choice-list">
                                            <div class="nametag-choice">
                                                <div class="effects-name">
                                                    <h3 style="font-style: italic; text-align: center;"
                                                        id="effects-name"><i class="fa-solid fa-heart-circle-check"
                                                            style="color: green;"></i> Основные эффекты</h3>
                                                    <h3 style="font-style: italic; text-align: center;"
                                                        id="effects-name"><i class="fa-solid fa-heart-circle-plus"
                                                            style="color: orange;"></i> Дополнительные эффекты</h3>
                                                </div>
                                                <div class="main-effects-content">
                                                    <div class="main-effects">
                                                        <ul style="">
                                                            <li><i class="fa-regular fa-circle"
                                                                    style="color: green;"></i> Гепатопротекторное</li>
                                                            <li><i class="fa-regular fa-circle"
                                                                    style="color: green;"></i> Противовоспалительное
                                                            </li>
                                                            <li><i class="fa-regular fa-circle"
                                                                    style="color: green;"></i> Антиоксидантное</li>
                                                        </ul>
                                                    </div>
                                                    <div class="additional-effects">
                                                        <ul style="">
                                                            <li><i class="fa-regular fa-circle"
                                                                    style="color: orange;"></i> Гипогликемическое</li>
                                                            <li><i class="fa-regular fa-circle"
                                                                    style="color: orange;"></i> Гиполипидемическое</li>
                                                            <li><i class="fa-regular fa-circle"
                                                                    style="color: orange;"></i> Антимикробное</li>
                                                        </ul>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <div class="recomend-list">
                                            <div class="nametag-recomend">
                                                <p
                                                    style="list-style-type: none; font-size: 1rem; margin: 0; text-align: center;">
                                                    10–50 мг / порция
                                                </p>
                                                <p
                                                    style="font-style: italic; font-size: 1rem; margin: 0; text-align: center;">
                                                    Стандарт 2%
                                                </p>
                                            </div>
                                            <div class="nametag-dose" style="">
                                                <p style="list-style-type: none; font-size: 1rem; margin: 0;">24мг</p>
                                                <p style="font-style: italic; font-size: 1rem; margin: 0;"><i
                                                        class="fa-solid fa-check" style="color: green;"></i> Соответсует
                                                    норме
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <button class="show-all">Показать всё</button>
                    </section>
                </div>
            </div>
        </section>
    </main>
</body>