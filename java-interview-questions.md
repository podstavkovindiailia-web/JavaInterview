# Вопросы для собеседования Java-разработчика (2026)

Составлено по скрипту интервьюера из [_raw/src.md](_raw/src.md): 33 вопроса в 5 блоках.
Формат каждого вопроса: **вопрос → краткий ответ → маленький пример → уточняющие вопросы**.

## Содержание

- [Блок 1. Core Java и ООП (7 вопросов)](#блок-1-core-java-и-ооп-7-вопросов)
- [Блок 2. Spring Framework (6 вопросов)](#блок-2-spring-framework-6-вопросов)
- [Блок 3. SQL и реляционные БД (5 вопросов)](#блок-3-sql-и-реляционные-бд-5-вопросов)
- [Блок 4. NoSQL, Kafka, Redis (5 вопросов)](#блок-4-nosql-kafka-redis-5-вопросов)
- [Блок 5. Архитектура и прочее (5 вопросов)](#блок-5-архитектура-и-прочее-5-вопросов)
- [Бонусные вопросы (31-33)](#бонусные-вопросы-31-33)
- [Шкала оценки](#шкала-оценки)

---

## Блок 1. Core Java и ООП (7 вопросов)

### 1. Коллекции: иерархия, List, Set, Queue

**Вопрос:** Расскажите об иерархии коллекций в Java. Каковы особенности List, Set, Queue? Как выбираете реализации в проекте?

**Ответ:**
- Корневые интерфейсы: `Collection` (одиночные элементы) и `Map` (ключ → значение).
- `List` — порядок + дубликаты: `ArrayList` (быстрый доступ), `LinkedList` (вставки/удаления).
- `Set` — уникальность: `HashSet` (O(1)), `TreeSet` (отсортированный, O(log n)).
- `Queue` — FIFO: `ArrayDeque`, `PriorityQueue` (по приоритету).
- `HashSet`/`TreeSet` **несинхронизированы** — для многопоточности `ConcurrentHashMap.newKeySet()` или `ConcurrentSkipListSet`.

**Пример:**

```java
List<String> list = new ArrayList<>();      // порядок, дубликаты можно
list.add("a");
list.add("a");                              // size = 2

Set<String> set = new HashSet<>();          // только уникальные
set.add("a");
set.add("a");                               // size = 1

Queue<String> queue = new ArrayDeque<>();   // FIFO
queue.add("first");
System.out.println(queue.poll());           // first
```

**Уточняющие:** потокобезопасная версия Set? Почему `HashSet` внутри использует `HashMap`?

---

### 2. LinkedList vs ArrayList

**Вопрос:** Сравните `ArrayList` и `LinkedList`. Что выберете для системы с частыми вставками в начало и редким чтением?

**Ответ:**

| Операция | ArrayList | LinkedList |
|---|---|---|
| Доступ по индексу | O(1) | O(n) |
| Вставка/удаление в конце | O(1) амортизировано | O(1) |
| Вставка/удаление в середине | O(n) | O(1) при наличии итератора |
| Память | меньше (только данные) | больше (данные + 2 ссылки) |

`ArrayList` выигрывает за счёт локальности данных (cache-friendly). Ловушка: «LinkedList всегда быстрее для вставок» — нет, если вставка сопровождается поиском по индексу, это O(n) у обоих.

**Пример:**

```java
List<Integer> array = new ArrayList<>();
LinkedList<Integer> linked = new LinkedList<>();

linked.addFirst(1);        // O(1)
array.add(0, 1);           // O(n): сдвиг всех элементов

array.get(100);            // O(1)
linked.get(100);           // O(n): обход от начала
```

**Уточняющие:** что будет, когда ArrayList заполнится? Как он увеличивает ёмкость? (Создаёт новый массив ~1.5× больше и копирует.)

---

### 3. TreeSet vs HashSet

**Вопрос:** Чем отличается `TreeSet` от `HashSet`? приведите пример, где TreeSet предпочтительнее.

**Ответ:**

| Характеристика | HashSet | TreeSet |
|---|---|---|
| Внутри | HashMap | TreeMap (красно-чёрное дерево) |
| Порядок | не гарантируется | отсортированный |
| Операции | O(1) в среднем | O(log n) |
| null | допускает | не допускает (NPE) |
| Доп. возможности | — | `subSet`, `headSet`, `tailSet`, компаратор |

TreeSet предпочтителен, когда нужен отсортированный обход или диапазоны (`headSet`, `tailSet`).

**Пример:**

```java
Set<String> set = new TreeSet<>();
set.add("banana");
set.add("apple");
System.out.println(set);               // [apple, banana] — отсортирован
System.out.println(set.first());       // apple
System.out.println(set.headSet("c"));  // [apple]

// set.add(null); // NullPointerException
```

**Уточняющие:** как TreeSet определяет порядок? Что будет с null?

---

### 4. HashMap: внутреннее устройство

**Вопрос:** Как устроена `HashMap` внутри? Как обрабатывает коллизии? Что изменилось в Java 8? Как работает resize?

**Ответ:**
1. Массив корзин `Node<K,V>[] table`.
2. Хеш: `(h = key.hashCode()) ^ (h >>> 16)` — старшие биты перемешиваются в младшие.
3. Индекс корзины: `(n - 1) & hash`.
4. Коллизия → связный список; с Java 8 при >8 элементах в корзине **и** capacity > 64 → красно-чёрное дерево.
5. Resize: при заполнении > 75% (`loadFactor = 0.75`) массив удваивается, элементы перераспределяются (дорогая операция).
6. `null`-ключ разрешён — хранится в корзине 0.

**Пример:**

```java
Map<String, Integer> map = new HashMap<>();
map.put("apple", 1);
// корзина: (table.length - 1) & hash("apple")

// Ловушка: изменяемый ключ
List<String> key = new ArrayList<>(List.of("a"));
map.put(key, 1);
key.add("b");          // hashCode изменился
map.get(key);          // null — запись "потеряна"
```

**Уточняющие:** почему loadFactor 0.75? Как обрабатываются null-ключи? Что будет с изменяемым ключом?

---

### 5. Способы создания потоков

**Вопрос:** Какие способы создания потоков есть в Java? Какой предпочтительнее? Как организуете 1000 параллельных задач?

**Ответ:**
- Наследование от `Thread` — плохо (нет множественного наследования).
- `Runnable` — задача без результата.
- `Callable<V>` + `Future` — результат и исключение.
- Современный подход: `ExecutorService` + `CompletableFuture`.
- 1000 задач → пул потоков, а не 1000 потоков (иначе OOM и переключения контекста).

**Пример:**

```java
// Runnable — без результата
new Thread(() -> System.out.println("task")).start();

// Callable — с результатом
ExecutorService es = Executors.newSingleThreadExecutor();
Future<String> future = es.submit(() -> "result");
System.out.println(future.get());   // блокирующее ожидание
es.shutdown();

// CompletableFuture — асинхронная цепочка
CompletableFuture.supplyAsync(() -> "data")
        .thenAccept(System.out::println);
```

**Уточняющие:** разница Runnable и Callable? Чем `CompletableFuture` лучше `Future`?

---

### 6. Синхронизация: synchronized, Lock, volatile

**Вопрос:** В чём разница между `synchronized`, `ReentrantLock` и `volatile`? Когда volatile недостаточно?

**Ответ:**

| Механизм | Что даёт | Особенности |
|---|---|---|
| `synchronized` | взаимная блокировка + видимость | автоматическое освобождение |
| `ReentrantLock` | взаимная блокировка | tryLock, тайм-ауты, прерывания, fair-режим |
| `volatile` | **только видимость** | не атомарен |

Volatile годится для флагов остановки, но `count++` (read-modify-write) не атомарен — нужна блокировка или `AtomicInteger`.

**Пример:**

```java
volatile boolean running = true;   // ✅ флагу volatile достаточно

private int count = 0;
private final ReentrantLock lock = new ReentrantLock();

public void increment() {          // volatile здесь не спас бы
    lock.lock();
    try {
        count++;
    } finally {
        lock.unlock();
    }
}
```

**Уточняющие:** как работает happens-before? Что будет при одновременном инкременте volatile-переменной?

---

### 7. SOLID принципы

**Вопрос:** Что такое SOLID? объясните каждый принцип на примерах Java/Spring.

**Ответ:**
- **S**RP — одна причина для изменения: слои `@Service` / `@Repository` / `@Controller`.
- **O**CP — открыт для расширения, закрыт для модификации: новая стратегия = новый класс, а не правка старого.
- **L**SP — подкласс заменим на базовый класс без сюрпризов.
- **I**SP — не навязывать неиспользуемые методы (пример: разделение `CrudRepository` и `JpaRepository`).
- **D**IP — зависеть от абстракций: конструкторная инъекция интерфейсов.

**Пример (OCP + DIP):**

```java
public interface Discount {
    double apply(double price);
}

public class VipDiscount implements Discount {
    public double apply(double price) { return price * 0.8; }
}

@Service
public class OrderService {
    private final Discount discount;          // зависимость от абстракции (DIP)

    public OrderService(Discount discount) {  // Spring внедрит сам
        this.discount = discount;
    }

    public double total(double price) {
        return discount.apply(price);         // новая скидка = новый класс, без правок (OCP)
    }
}
```

**Уточняющие:** какой принцип нарушается, когда в одном классе и бизнес-логика, и работа с БД? Пример нарушения LSP?

---

## Блок 2. Spring Framework (6 вопросов)

### 8. Dependency Injection

**Вопрос:** Что такое DI? Какие типы инъекций есть в Spring? Какой предпочтительнее? Как внедрить опциональную зависимость?

**Ответ:**
- Суть: объекты получают зависимости извне (из контейнера), а не создают сами.
- Конструкторная инъекция ✅ — `final`-поля, иммутабельность, лёгкое тестирование; рекомендуется.
- Сеттерная — для опциональных зависимостей.
- Полевая (`@Autowired` на поле) ❌ — сложно тестировать, зависимости невидимы.
- Циклические зависимости — перестроить архитектуру или `@Lazy`.

**Пример:**

```java
@Service
public class UserService {
    private final UserRepository repo;

    public UserService(UserRepository repo) {   // единственный конструктор — @Autowired не нужен
        this.repo = repo;
    }

    public User find(Long id) {
        return repo.findById(id).orElseThrow();
    }
}

// Тест без Spring:
UserService service = new UserService(mockRepository);
```

**Уточняющие:** как решить циклическую зависимость? Что такое `@Qualifier`?

---

### 9. Жизненный цикл Spring Bean

**Вопрос:** Опишите жизненный цикл бина от создания до уничтожения. Что будет, если использовать и `@PostConstruct`, и `InitializingBean`?

**Ответ:**
1. Конструктор → 2. внедрение зависимостей → 3. Aware-интерфейсы (`BeanNameAware`, `ApplicationContextAware`) → 4. `@PostConstruct` → 5. `afterPropertiesSet()` → 6. `init-method` → **бин готов** → 7. `@PreDestroy` → 8. `destroy()`.
Порядок перехватов: сначала `@PostConstruct`, потом `afterPropertiesSet()`. `BeanPostProcessor` позволяет перехватить инициализацию любого бина (на нём стросятся AOP-прокси).

**Пример:**

```java
@Component
public class CacheWarmer implements InitializingBean {

    @PostConstruct
    public void init() {
        System.out.println("1. @PostConstruct");
    }

    @Override
    public void afterPropertiesSet() {
        System.out.println("2. afterPropertiesSet");
    }
}
```

**Уточняющие:** зачем нужен `BeanPostProcessor`? Как инициализировать бин после всех остальных?

---

### 10. @Component, @Service, @Repository, @Controller

**Вопрос:** Чем отличаются стереотипные аннотации? Есть ли функциональные различия?

**Ответ:**
- `@Component` — общий бин, регистрируется компонент-сканом.
- `@Service` — семантический маркер бизнес-слоя (функционально как `@Component`).
- `@Repository` — **функциональное отличие**: переводит исключения JDBC/Hibernate в иерархию `DataAccessException`.
- `@Controller` — распознаётся `DispatcherServlet` (веб-слой); `@RestController` = `@Controller` + `@ResponseBody`.

**Пример:**

```java
@Repository
public class JdbcUserRepository implements UserRepository {
    public User findById(Long id) {
        // SQLException / JDBCException
        // → Spring автоматически переведёт в DataAccessException
        //   (DataIntegrityViolationException и т.д.)
    }
}
```

**Уточняющие:** что будет, если использовать `@Component` вместо `@Repository`? Как Spring сканирует компоненты?

---

### 11. Filter vs Interceptor

**Вопрос:** В чём разница между Filter и Interceptor в Spring Web? Кто может получить доступ к параметрам метода контроллера?

**Ответ:**

| Характеристика | Filter | Interceptor |
|---|---|---|
| Уровень | Servlet API | Spring MVC |
| Выполняется | до DispatcherServlet | вокруг метода контроллера |
| Доступ к бинам | ограниченно (WebApplicationContext) | полный |
| Доступ к обработчику | нет | да (`HandlerMethod`) |

Filter: CORS, логирование запросов, сжатие. Interceptor: проверка прав на конкретные методы, замер времени выполнения.

**Пример:**

```java
// Filter — уровень servlet-контейнера
@Component
public class RequestLogFilter extends OncePerRequestFilter {
    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res,
                                    FilterChain chain) throws Exception {
        long start = System.currentTimeMillis();
        chain.doFilter(req, res);
        log.info("{} {} -> {} ms", req.getMethod(), req.getRequestURI(),
                 System.currentTimeMillis() - start);
    }
}

// Interceptor — видит метод контроллера
@Component
public class TimingInterceptor implements HandlerInterceptor {
    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
        if (handler instanceof HandlerMethod hm) {
            log.debug("Вызов метода: {}", hm.getMethod());
        }
        return true;
    }
}
```

**Уточняющие:** как зарегистрировать кастомный Filter в Spring Boot? Какие методы у `HandlerInterceptor`?

---

### 12. JDK Dynamic Proxy vs CGLIB

**Вопрос:** Как Spring AOP реализует прокси? Разница JDK Proxy и CGLIB? Что будет для класса без интерфейсов?

**Ответ:**
- JDK Dynamic Proxy — основан на интерфейсах (`InvocationHandler`).
- CGLIB — создание подкласса; не проксирует `final` классы и методы.
- Spring выбирает автоматически: есть интерфейс → JDK Proxy; нет → CGLIB. В Spring Boot по умолчанию CGLIB (`proxyTargetClass=true`).
- Следствие: `@Transactional` не работает при self-invocation — вызов обходит прокси.

**Пример:**

```java
public interface Greeting { void say(); }

// JDK Proxy — нужен интерфейс
Greeting proxy = (Greeting) Proxy.newProxyInstance(
        Greeting.class.getClassLoader(),
        new Class<?>[]{Greeting.class},
        (p, method, args) -> {
            System.out.println("before");
            Object result = method.invoke(target, args);
            System.out.println("after");
            return result;
        });

// CGLIB — подкласс без интерфейса
Enhancer enhancer = new Enhancer();
enhancer.setSuperclass(MyService.class);
enhancer.setCallback(new TimingInterceptor());
```

**Уточняющие:** как принудительно включить CGLIB? Почему `@Transactional` не работает из того же класса?

---

### 13. Паттерны: Singleton, Builder, Strategy

**Вопрос:** Расскажите о Singleton, Builder и Strategy. Примеры реализации на Java.

**Ответ:**
- **Singleton** — один экземпляр на JVM; лучший способ — `enum` (защита от reflection и десериализации); double-checked locking требует `volatile`.
- **Builder** — пошаговое создание сложного объекта вместо конструктора с кучей параметров.
- **Strategy** — взаимозаменяемые алгоритмы за интерфейсом; в Spring: `@Autowired List<Strategy>`.

**Пример:**

```java
// Singleton через enum
public enum AppConfig {
    INSTANCE;
    public String getUrl() { return "jdbc:postgresql://..."; }
}

// Builder
User user = User.builder()
        .name("John")
        .age(30)
        .build();

// Strategy
public interface PaymentStrategy { void pay(int amount); }

public class CardPayment implements PaymentStrategy {
    public void pay(int amount) { /* списание с карты */ }
}
public class PayPalPayment implements PaymentStrategy {
    public void pay(int amount) { /* списание через PayPal */ }
}
```

**Уточняющие:** проблемы double-checked locking? Разница Builder и Factory? Где Strategy в Spring?

---

## Блок 3. SQL и реляционные БД (5 вопросов)

### 14. ACID, уровни изоляции, N+1 проблема

**Вопрос:** Объясните ACID, уровни изоляции транзакций и N+1 проблему.

**Ответ:**
- **ACID**: Atomicity (всё или ничего), Consistency (целостность), Isolation (изолированность), Durability (сохранность после commit).
- Уровни изоляции и защищаемые проблемы:

| Уровень | Dirty Read | Non-Repeatable Read | Phantom Read |
|---|---|---|---|
| READ UNCOMMITTED | возможно | возможно | возможно |
| READ COMMITTED | нет | возможно | возможно |
| REPEATABLE READ | нет | нет | возможно* |
| SERIALIZABLE | нет | нет | нет |

\* В PostgreSQL REPEATABLE READ защищает от фантомов благодаря MVCC.
- **N+1**: 1 запрос на список + N запросов за связанными сущностями. Решение: `JOIN FETCH`, `@EntityGraph`, batch-загрузка.

**Пример:**

```java
public interface OrderRepository extends JpaRepository<Order, Long> {

    @EntityGraph(attributePaths = "customer")   // один запрос с JOIN вместо N+1
    List<Order> findAll();

    @Query("select o from Order o join fetch o.customer")
    List<Order> findAllFetch();
}
```

**Уточняющие:** какой уровень изоляции по умолчанию в вашей БД? Как решить N+1 в JPA?

---

### 15. Оптимистическая vs пессимистическая блокировка

**Вопрос:** Чем отличаются оптимистическая и пессимистическая блокировки в JPA? Когда использовать?

**Ответ:**
- **Оптимистическая**: поле `@Version`; при обновлении проверяется версия; конфликт → `OptimisticLockException` (нужно повторить транзакцию). Когда преобладают чтения и конфликты редки.
- **Пессимистическая**: `SELECT ... FOR UPDATE`; строка блокируется до конца транзакции. Когда конфликты частые (остатки на складе, списание денег).

**Пример:**

```java
@Entity
public class Product {
    @Id @GeneratedValue
    private Long id;
    private int stock;

    @Version                       // оптимистическая блокировка
    private Long version;
}

public interface ProductRepository extends JpaRepository<Product, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)   // SELECT ... FOR UPDATE
    @Query("select p from Product p where p.id = :id")
    Optional<Product> findByIdForUpdate(@Param("id") Long id);
}
```

**Уточняющие:** как обработать `OptimisticLockException`? Какие типы пессимистических блокировок есть в JPA?

---

### 16. JOIN: INNER, LEFT, RIGHT, FULL

**Вопрос:** Объясните разницу между видами JOIN. Когда используете LEFT JOIN вместо INNER?

**Ответ:**
- `INNER JOIN` — только совпадающие строки.
- `LEFT JOIN` — все строки левой таблицы + совпадения из правой (или NULL).
- `RIGHT JOIN` — зеркальный LEFT.
- `FULL JOIN` — все строки обеих таблиц.

LEFT JOIN нужен, когда нужны все записи одной таблицы независимо от наличия связанных (например, все клиенты, включая тех, у кого нет заказов).

**Пример:**

```sql
-- Все покупатели, даже без заказов
SELECT c.name, o.total
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id;

-- Только покупатели с заказами
SELECT c.name, o.total
FROM customers c
INNER JOIN orders o ON o.customer_id = c.id;
```

**Уточняющие:** что будет, если у покупателя несколько заказов? Как избежать дубликатов?

---

### 17. JOIN vs EXISTS vs IN

**Вопрос:** В чём разница между JOIN, EXISTS и IN для проверки наличия связанных данных? Когда EXISTS быстрее IN?

**Ответ:**
- `JOIN` — когда нужны данные из обеих таблиц; может создавать дубликаты → нужен `DISTINCT`.
- `EXISTS` — проверка наличия; останавливается на первом совпадении; быстрее на больших данных.
- `IN` — простая проверка по одному полю; медленнее на больших подзапросах; NULL в подзапросе ломает логику.

**Пример:**

```sql
-- ✅ EXISTS — оптимально для "есть ли заказы?"
SELECT c.*
FROM customers c
WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);

-- ❌ IN — медленнее на больших данных
SELECT c.*
FROM customers c
WHERE c.id IN (SELECT customer_id FROM orders);
```

**Уточняющие:** что будет, если в подзапросе IN окажется NULL? Когда JOIN предпочтительнее EXISTS?

---

### 18. GROUP BY, HAVING, агрегатные функции

**Вопрос:** Что такое GROUP BY? Разница WHERE и HAVING? Найдите покупателей с суммой заказов больше 10000.

**Ответ:**
- `WHERE` — фильтрует строки **до** группировки; агрегатные функции использовать нельзя.
- `HAVING` — фильтрует группы **после** группировки; агрегаты можно.
- Агрегатные функции: `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`.

**Пример:**

```sql
SELECT customer_id, SUM(total) AS spent
FROM orders
WHERE status = 'DELIVERED'     -- фильтр строк до группировки
GROUP BY customer_id           -- группировка
HAVING SUM(total) > 10000;     -- фильтр групп после
```

**Уточняющие:** можно ли агрегатную функцию в WHERE? Что вернёт `COUNT(*)` для пустой таблицы? (0)

---

## Блок 4. NoSQL, Kafka, Redis (5 вопросов)

### 19. SQL vs NoSQL

**Вопрос:** В чём разница SQL и NoSQL? Когда что выбираете?

**Ответ:**

| Характеристика | SQL (PostgreSQL, MySQL) | NoSQL (MongoDB, Cassandra) |
|---|---|---|
| Схема | фиксированная (DDL) | гибкая (schemaless) |
| Транзакции | ACID | BASE (слабая согласованность) |
| Масштабирование | вертикальное | горизонтальное |
| Запросы | JOIN, GROUP BY | ограничены |

SQL: сложные связи, строгая целостность, аналитика. NoSQL: большие объёмы, частые изменения схемы, кэши, сессии, ленты. CAP-теорема: одновременно достижимы только 2 из {Consistency, Availability, Partition tolerance}.

**Пример:**

```java
// SQL — строгая схема и транзакции
@Transactional
public void transfer(Long from, Long to, int amount) {
    accountRepo.debit(from, amount);
    accountRepo.credit(to, amount);
}

// NoSQL — гибкий документ, горизонтальное масштабирование
Document session = Document.parse(
    "{ \"_id\": \"s1\", \"user\": \"john\", \"cart\": [] }");
mongoTemplate.insert("sessions", session);
```

**Уточняющие:** что такое CAP-теорема? Типы NoSQL (Key-Value, Document, Column, Graph)? Пример, когда NoSQL подвёл?

---

### 20. Redis: структуры данных и применение

**Вопрос:** Что такое Redis? Какие структуры данных поддерживает? Как реализуете рейтинг пользователей?

**Ответ:** Redis — in-memory key-value хранилище с персистентностью (RDB/AOF), микросекундный отклик.

| Тип | Команды | Применение |
|---|---|---|
| String | SET, GET, INCR | кэш, счётчики, сессии |
| List | LPUSH, LPOP | очереди, история |
| Set | SADD, SISMEMBER | теги, лайки |
| Sorted Set | ZADD, ZRANGE | рейтинги, топ-листы |
| Hash | HSET, HGETALL | объекты пользователя |

Применение: кэш (Spring Cache), сессии, распределённые блокировки (Redisson), rate limiting, счётчики.

**Пример:**

```java
StringRedisTemplate redis;

// String: счётчик
redis.opsForValue().increment("page:views");

// Hash: объект пользователя
redis.opsForHash().putAll("user:1", Map.of("name", "John", "age", "30"));

// Sorted Set: рейтинг и топ-10
redis.opsForZSet().incrementScore("rating", "user:1", 5);
Set<ZSetOperations.TypedTuple<String>> top =
        redis.opsForZSet().reverseRangeWithScores("rating", 0, 9);
```

**Уточняющие:** RDB vs AOF? распределённые блокировки? когда нужен Redis Cluster?

---

### 21. Redis vs Memcached

**Вопрос:** Сравните Redis и Memcached. Что важнее для проекта — структуры данных или производительность?

**Ответ:**

| Характеристика | Redis | Memcached |
|---|---|---|
| Модель данных | key-value + структуры | только строки |
| Персистентность | RDB/AOF | нет, только память |
| Репликация | master-slave | нет |
| Кластеризация | Redis Cluster | через клиенты |
| Pub/Sub, Lua | да | нет |
| Производительность | очень высокая | ещё выше (проще модель) |

Redis — когда нужны структуры, персистентность, репликация. Memcached — когда нужен простой быстрый key-value кэш.

**Пример:**

```java
// Redis: кэш через Spring Cache + структуры данных
@Cacheable(value = "users", key = "#id")
public User findById(Long id) {
    return repo.findById(id).orElseThrow();
}

// Memcached: только "положил/взял строку"
// memcached.set("users:1", json, 3600); // ttl = 1 час
```

**Уточняющие:** можно ли Redis как основную БД? Что будет с Memcached при перезапуске? (Всё пропадёт.)

---

### 22. Apache Kafka: архитектура, топики, партиции

**Вопрос:** Объясните архитектуру Kafka. Гарантируется ли порядок сообщений?

**Ответ:**
- Kafka — распределённая платформа потоковой передачи данных (event streaming).
- Компоненты: Producer (пишет), Consumer (читает), Topic (логическая категория), Partition (шард), Offset (позиция в партиции), Broker (сервер).
- Сообщения не удаляются после чтения — хранятся по retention-политике.
- **Порядок гарантирован только внутри одной партиции** → отправлять связанные сообщения с одним ключом.
- Consumer Group: партиции делятся между консьюмерами одной группы.

**Пример:**

```java
// Producer: ключ → сообщение попадёт в одну партицию → порядок сохранится
kafkaTemplate.send("orders", event.getOrderId(), event);

// Consumer: группа делит партиции между собой
@KafkaListener(topics = "orders", groupId = "order-service")
public void handle(OrderEvent event) {
    orderService.process(event);
}
```

**Уточняющие:** как выбрать число партиций? что будет при падении консьюмера? как работает rebalancing?

---

### 23. Kafka vs RabbitMQ vs ActiveMQ

**Вопрос:** Когда выбрать Kafka, а когда RabbitMQ?

**Ответ:**

| Характеристика | Kafka | RabbitMQ | ActiveMQ |
|---|---|---|---|
| Модель | лог (pull) | брокер (push) | брокер (push) |
| Хранение | долгое (дни/месяцы) | пока не обработано | пока не обработано |
| Пропускная способность | миллионы msg/сек | десятки тыс. | десятки тыс. |
| Управление потоком | консьюмер | брокер | брокер |

Kafka — потоки, логи событий, метрики, аналитика. RabbitMQ — очереди задач, RPC, микросервисы. ActiveMQ — legacy и JMS-стандарт. Для простой очереди задач Kafka — оверкилл.

**Пример:**

```java
// RabbitMQ — классическая очередь задач: сообщение исчезает после обработки
@RabbitListener(queues = "email.queue")
public void sendEmail(EmailTask task) {
    emailService.send(task);   // ack → сообщение удалено из очереди
}
```

**Уточняющие:** что такое Dead Letter Queue? как обрабатывать необработанные сообщения? что такое Exchange в RabbitMQ?

---

### 24. Kafka: гарантии доставки, идемпотентность

**Вопрос:** Какие гарантии доставки есть в Kafka? Как достичь exactly-once? Что такое идемпотентный продюсер?

**Ответ:**

| Гарантия | Описание | Риск |
|---|---|---|
| at-most-once | 0 или 1 раз | потеря данных |
| at-least-once | 1 и более раз | дубликаты |
| exactly-once | ровно один раз | сложность, цена |

Exactly-once: продюсер `enable.idempotence=true` (ProducerID + SequenceNumber, брокер отбрасывает дубли) + атомарная фиксация offset и результата (транзакции / Kafka Streams). На стороне консьюмера — дедупликация по ID сообщения.

**Пример:**

```java
// Идемпотентный продюсер
props.put(ProducerConfig.ENABLE_IDEMPOTENCE_CONFIG, true);
props.put(ProducerConfig.ACKS_CONFIG, "all");

// Консьюмер: дедупликация по ID сообщения
@KafkaListener(topics = "orders", groupId = "svc")
public void handle(OrderEvent event) {
    if (redis.hasKey("processed:" + event.getId())) return;  // дубликат
    orderService.process(event);
    redis.set("processed:" + event.getId(), "1", Duration.ofHours(1));
}
```

**Уточняющие:** как настроить exactly-once? что такое transactional producer? достаточно ли `enable.auto.commit=false`? (Нет.)

---

## Блок 5. Архитектура и прочее (5 вопросов)

### 25. Stream API: основные операции

**Вопрос:** Что такое Stream API? Какие операции бывают? Напишите фильтр имён, начинающихся с «A», в верхний регистр с сортировкой.

**Ответ:**
- Промежуточные (ленивые): `filter`, `map`, `flatMap`, `sorted`, `distinct`, `limit`, `skip`.
- Терминальные (запускают выполнение): `collect`, `forEach`, `reduce`, `count`, `anyMatch`, `findFirst`.
- Стримы ленивы: без терминальной операции код не выполнится. Стрим одноразовый.

**Пример:**

```java
List<String> result = names.stream()
        .filter(n -> n.startsWith("A"))
        .map(String::toUpperCase)
        .sorted()
        .collect(Collectors.toList());
```

**Уточняющие:** разница `map` и `flatMap`? что будет при второй терминальной операции? когда `parallelStream`?

---

### 26. Collectors: группировка и агрегация

**Вопрос:** Как выполнить группировку, агрегацию и разбивку данных через Collectors?

**Ответ:** Основные collect-операторы: `groupingBy`, `partitioningBy`, `counting`, `joining`, `toMap`, `reducing`. `partitioningBy` — частный случай группировки по булеву признаку (ровно две группы).

**Пример:**

```java
// Группировка людей по городу
Map<String, List<Person>> byCity =
        persons.stream().collect(Collectors.groupingBy(Person::getCity));

// Сколько людей в каждом городе
Map<String, Long> countByCity = persons.stream()
        .collect(Collectors.groupingBy(Person::getCity, Collectors.counting()));

// Взрослые / несовершеннолетние
Map<Boolean, List<Person>> adults = persons.stream()
        .collect(Collectors.partitioningBy(p -> p.getAge() >= 18));
```

**Уточняющие:** разница groupingBy и partitioningBy? группировка по нескольким полям?

---

### 27. ExecutorService и пулы потоков

**Вопрос:** Какие типы пулов потоков предоставляет Java? Как правильно завершить работу ExecutorService?

**Ответ:**

| Пул | Метод | Сценарий |
|---|---|---|
| Fixed | `newFixedThreadPool(n)` | предсказуемая нагрузка |
| Cached | `newCachedThreadPool()` | много коротких задач |
| Single thread | `newSingleThreadExecutor()` | строгая FIFO-очередь |
| Scheduled | `newScheduledThreadPool(n)` | периодические задачи |

Обязательно вызывать `shutdown()` — иначе пул удержит JVM от завершения.

**Пример:**

```java
ExecutorService pool = Executors.newFixedThreadPool(4);
try {
    for (Runnable task : tasks) {
        pool.submit(task);
    }
} finally {
    pool.shutdown();                                // не принимать новые задачи
    if (!pool.awaitTermination(1, TimeUnit.MINUTES)) {
        pool.shutdownNow();                         // прервать выполняющиеся
    }
}
```

**Уточняющие:** разница `shutdown()` и `shutdownNow()`? что будет без shutdown()? как дождаться незавершённых задач?

---

### 28. Deadlock, Livelock, Starvation

**Вопрос:** Объясните Deadlock, Livelock и Starvation. Пример deadlock и как его избежать?

**Ответ:**
- **Deadlock** — потоки навечно ждут друг друга. Решение: единый порядок захвата блокировок, `tryLock` с тайм-аутом.
- **Livelock** — потоки что-то делают (уступают друг другу), но продвижения нет. Решение: случайные задержки (backoff).
- **Starvation** — поток не получает ресурс из-за приоритетов/несправедливости. Решение: fair-блокировки.

**Пример:**

```java
// ❌ Deadlock: разный порядок захвата
// Поток A: lock(m1) -> lock(m2)
// Поток B: lock(m2) -> lock(m1)

// ✅ Единый порядок захвата — deadlock невозможен
void transfer(Account from, Account to, int amount) {
    Account first  = from.getId() < to.getId() ? from : to;
    Account second = from.getId() < to.getId() ? to : from;
    synchronized (first) {
        synchronized (second) {
            from.withdraw(amount);
            to.deposit(amount);
        }
    }
}
```

**Уточняющие:** как найти deadlock в работающем приложении? что такое `ThreadMXBean`? как помогает `ReentrantLock.tryLock`?

---

### 29. ConcurrentHashMap vs Hashtable vs synchronizedMap

**Вопрос:** Какой потокобезопасный Map предпочтительнее и почему? Как работает ConcurrentHashMap под капотом?

**Ответ:**
- `Hashtable` — блокировка всей карты на всю операцию, устарел.
- `Collections.synchronizedMap()` — одна блокировка на всё; низкая конкурентность.
- `ConcurrentHashMap` — ✅ всегда: блокировка на уровне отдельной корзины (Java 8+: CAS + synchronized только на узле при коллизии), чтение вообще без блокировок.

**Пример:**

```java
ConcurrentHashMap<String, Integer> map = new ConcurrentHashMap<>();

map.putIfAbsent("retries", 0);             // атомарно
map.computeIfAbsent("user:1", k -> 0);     // ленивая инициализация
map.merge("retries", 1, Integer::sum);     // атомарный инкремент
```

**Уточняющие:** что такое CAS? можно ли ConcurrentHashMap в однопоточном приложении?

---

### 30. CompletableFuture

**Вопрос:** Что такое CompletableFuture? Чем лучше Future? Пример цепочки и обработки ошибок.

**Ответ:**
- `Future` — блокирующий `get()`, нет композиции задач.
- `CompletableFuture` — неблокируемые цепочки: `thenApply` (преобразовать результат), `thenAccept` (потребить), `thenRun` (без входа), `exceptionally` (обработка ошибок), `allOf`/`anyOf` (объединение).

**Пример:**

```java
CompletableFuture.supplyAsync(() -> fetchUser(id))     // асинхронно читаем
        .thenApply(User::getName)                       // преобразуем
        .thenAccept(name -> System.out.println(name))   // consumes результат
        .exceptionally(ex -> {                          // обработка ошибок
            log.error("Не удалось загрузить пользователя", ex);
            return null;
        });
```

**Уточняющие:** разница thenApply/thenAccept/thenRun? exceptionally vs whenComplete? как объединить несколько CompletableFuture?

---

## Бонусные вопросы (31-33)

### 31. Скоупы бинов в Spring

**Вопрос:** Какие бывают скоупы? Когда использовать prototype вместо singleton?

**Ответ:** `singleton` (по умолчанию — один экземпляр на контейнер), `prototype` (новый экземпляр при каждом запросе), веб-скоупы: `request`, `session`, `application`. Prototype — когда бин хранит состояние, но beware: контейнер не управляет его жизненным циклом после создания.

**Пример:**

```java
@Component
@Scope("prototype")
public class ReportTask {          // новый экземпляр при каждом внедрении
    private int processed;
}

// Prototype в singleton-бине — через ObjectProvider
@Service
public class ReportService {
    private final ObjectProvider<ReportTask> tasks;

    public ReportService(ObjectProvider<ReportTask> tasks) {
        this.tasks = tasks;
    }

    public void run() {
        tasks.getObject().process();   // каждый раз новый экземпляр
    }
}
```

---

### 32. @Transactional: как работает?

**Вопрос:** Как работает @Transactional под капотом? Почему не работает при вызове из того же класса?

**Ответ:**
- Работает через **AOP-прокси**: вызов идёт через прокси, который открывает/коммитит/откатывает транзакцию.
- Только `public`-методы.
- Self-invocation игнорируется: вызов `method()` внутри того же класса идёт напрямую, мимо прокси.
- Атрибуты: `propagation`, `isolation`, `rollbackFor`, `timeout`.
- По умолчанию откат только на `RuntimeException`/`Error`; для checked-исключений нужен `rollbackFor`.

**Пример:**

```java
@Service
public class OrderService {

    @Transactional
    public void placeOrder(Order order) { /* ... */ }

    public void processBatch(List<Order> orders) {
        for (Order o : orders) {
            placeOrder(o);   // ❌ транзакция НЕ сработает: вызов мимо прокси
        }
    }
}

// Решение: вынести placeOrder в отдельный бин
// или получить прокси самого себя через ObjectProvider<OrderService>
```

---

### 33. Propagation в @Transactional

**Вопрос:** Какие propagation-уровни есть? Когда REQUIRES_NEW, а когда MANDATORY? Что такое NESTED?

**Ответ:**
- `REQUIRED` (по умолчанию) — присоединиться к существующей или создать новую.
- `REQUIRES_NEW` — всегда новая транзакция, текущая приостанавливается (аудит, логирование, которые должны остаться даже при откате).
- `MANDATORY` — обязательна существующая транзакция, иначе исключение.
- `NESTED` — вложенная транзакция (savepoint) внутри текущей; откат только вложенной.
- `SUPPORTS` — с транзакцией, если есть; иначе без транзакции.

**Пример:**

```java
@Service
public class OrderService {

    @Transactional
    public void placeOrder(Order order) {
        orderRepo.save(order);
        auditService.log("Заказ создан");   // отдельная транзакция:
    }                                       // запись в аудит останется,
}                                           // даже если placeOrder откатится

@Service
public class AuditService {

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void log(String message) {
        auditRepo.save(new Audit(message));
    }
}
```

---

## Шкала оценки

| Уровень | Баллы | Описание |
|---|---|---|
| Junior | 10-15 | Знает Core Java, базовый SQL, простые паттерны |
| Junior+ | 16-22 | Уверенные знания коллекций, многопоточности, Spring basics |
| Middle | 23-30 | Глубокое понимание Spring, SQL, JPA, умеет оптимизировать |
| Middle+ | 31-38 | Архитектурное мышление, знает Redis/Kafka на базовом уровне |
| Senior | 39-45 | Полное понимание всех тем, опыт event-driven архитектур |

### Короткие правила интервьюера

1. Начинайте с лёгких вопросов — разогрев кандидата.
2. Углубляйтесь: «А почему?», «А что если?» — отсекают заученные ответы.
3. Спрашивайте про реальный опыт: «Как вы использовали Redis/Kafka в проекте?».
4. Давайте практические задачи: «Напишите код, который делает X».
5. Оставляйте время на вопросы кандидата.
