import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlus, faDatabase } from '@fortawesome/free-solid-svg-icons';
import { getStats } from '@/db/queries';
import { Btn, PageTitle } from '@/components/ui';

export const dynamic = 'force-dynamic';

/**
 * Разделы системы — карточки `.system-card` из оригинального прототипа.
 * Фоновые изображения перенесены из `public/index-image` оригинала:
 * #Database → 33801.jpg, #Bio-Database → high-angle-science-elements.jpg,
 * #Constructs → high-angle-plants-microscope.jpg, #Products → pills still life.
 */
const SECTIONS = [
  { href: '/plants', title: 'Растения', image: '/sections/database.jpg' },
  { href: '/materials', title: 'Сырьё', image: '/sections/substances.jpg' },
  { href: '/suppliers', title: 'Поставщики', image: '/sections/suppliers.jpg' },
  { href: '/constructor', title: 'Конструктор', image: '/sections/constructor.jpg' },
  { href: '/products', title: 'Продукты', image: '/sections/products.jpg' },
];

const QUICK_LINKS = [
  { href: '/plants/new', label: 'Добавить растение', icon: faPlus },
  { href: '/materials/new', label: 'Добавить сырьё', icon: faPlus },
  { href: '/suppliers/new', label: 'Добавить поставщика', icon: faPlus },
  { href: '/constructor', label: 'Создать продукт', icon: faPlus },
  { href: '/products', label: 'Мои продукты', icon: faDatabase },
];

export default async function HomePage() {
  const stats = await getStats();

  return (
    <main>
      {/* hero */}
      <section className="flex flex-col items-center px-5 py-10">
        <h1 className="m-0 w-[350px] border-x border-paper plate py-1 text-center text-hero font-extralight leading-tight">
          ФитоСинергия
        </h1>
        <p className="mx-auto mt-0 max-w-[800px] border-x border-paper plate px-12 py-4 text-center text-subtitle">
          разработка фитопрепаратов и БАД: рецептура, дозировки, совместимость
        </p>

        <div className="mt-10 flex flex-wrap justify-center gap-8">
          {stats.map((s) => (
            <div
              key={s.label}
              className="flex min-w-[220px] flex-col items-center border-x border-paper plate px-5 text-center"
            >
              <p className="text-subtitle">{s.label}</p>
              <p className="mb-5 mt-0 text-stat leading-none">{s.value}</p>
            </div>
          ))}
        </div>
      </section>

      <PageTitle>Разделы системы</PageTitle>

      {/* Светлая панель по ширине содержимого со скруглёнными углами */}
      <section className="px-5 py-8">
        <div className="panel mx-auto w-fit max-w-full px-8 py-10 text-ink">
          <div className="flex flex-wrap justify-center gap-8">
            {SECTIONS.map((s) => (
              <Link
                key={s.title}
                href={s.href}
                className="circle-card h-[240px] w-[240px]"
                style={{ backgroundImage: `url(${s.image})` }}
              >
                <span className="text-[1.75rem] leading-tight">{s.title}</span>
              </Link>
            ))}
          </div>

          <div className="mt-12 flex flex-col">
            <PageTitle className='[color:var(--color-ink)]'>Быстрый доступ</PageTitle>
            <div className="mt-6 flex flex-wrap justify-center gap-10">
              {QUICK_LINKS.map(({ href, label, icon }) => (
                <Btn key={label} as={Link} href={href} className="text-subtitle">
                  <FontAwesomeIcon icon={icon} fixedWidth />
                  {label}
                </Btn>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
