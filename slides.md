---
title: A Whorlwind Tour — Building a Rust Async Executor
info: |
  Rust NYC UnConf 2026 · Michael Gattozzi
  The executor: https://github.com/mgattozzi/whorl
author: Michael Gattozzi
theme: default
colorSchema: dark
aspectRatio: 16/9
canvasWidth: 980
fonts:
  sans: Inter Variable
  mono: Roboto Mono
  provider: none
exportFilename: slides
download: false
layout: cover
eyebrow: Rust NYC UnConf 2026
meta: Michael Gattozzi · github.com/mgattozzi/whorl · github.com/mgattozzi/unconf2026
---
# A Whorlwind Tour

Building and Understanding Rust Async Executors, using only the Standard Library

---
layout: split
eyebrow: Opening
---

## You’ve written code like this a hundred times

::left::

```rust
#[tokio::main]
async fn main() {
    match my_async_code().await {
        Ok(()) => println!("I ran asynchronous code"),
        Err(e) => {
            eprintln!("My async code failed: {e}");
            std::process::exit(1);
        }
    }
}
```

::right::

### You might be asking yourself though:

- What is running my code?
- How does it work?
- Is `tokio` special?

---
layout: split
eyebrow: Opening
---
## What are we actually learning about today

::left::

```rust
fn main() {
    let body = async {
        match my_async_code().await {
            Ok(()) => {
                println!("I ran asynchronous code");
            }
            Err(e) => {
                eprintln!("My async code failed: {0}", e);
                std::process::exit(1);
            }
        }
    };
    // Omitted for brevity
    {
        use tokio::runtime::Builder;
        return Builder::new_multi_thread()
            .enable_all()
            .build()
            .expect("Failed building the Runtime")
            .block_on(body);
    }
}
```
::right::

### We want to learn:

- What this Runtime type is
- How we can make one ourselves
- The fundamental types and traits all executors share in stdlib
- How those types and traits work

---
layout: statement
---

# There is no magic, just many synchronous functions in an async trenchcoat.

---
layout: split
eyebrow: Opening
cols: 1fr 1fr
---

## Hi, I’m Michael

::left::

- Worked as a Senior Software Engineer at companies like InfluxData and Fastly
- Using Rust since 1.0 back in 2015
- I've seen us go from `futures` 0.1, to await vs .await, to where we are today
- whorl started life as a class I taught at RustConf 2018
- Currently looking for a new role

::right::

<img src="./assets/headshot.jpg"></img>

---
eyebrow: Opening
---

## What we'll cover

<Cards :cols="3">
  <Card num="01" title="See it run">A small demo before we learn how it works</Card>
  <Card num="02" title="Writing futures by hand">Learn about Poll::Pending, Poll::Ready and .await</Card>
  <Card num="03" title="Pin, Context, and Waker">Understanding what they actually do</Card>
  <Card num="04" title="Building Whorl">Making our executor so it can run Futures</Card>
  <Card num="05" title="Runtimes in the wild">Learning about different executors in the ecosystem and the problems that plague them</Card>
  <Card num="06" title="Q&A">Time to answer your burning questions</Card>
</Cards>

---
layout: section
num: "01"
---

# See whorl run
A small demo before we learn how it works

---
layout: split-code
eyebrow: See whorl run
split: 21
---

```rust {all|3-5|6|7-9|11-16|18-20|22-30|25-28|32-35|37-38}
#[test]
fn library_test() {
    use crate::{futures::Sleep, runtime};
    use rand::Rng;
    use std::time::SystemTime;
    runtime::block_on(async {
        const SECOND: u128 = 1000;
        println!("Begin Asynchronous Execution");
        let mut rng = rand::thread_rng();

        let time = || {
            SystemTime::now()
                .duration_since(SystemTime::UNIX_EPOCH)
                .unwrap()
                .as_secs()
        };

        for i in 0..5 {
            let random = rng.gen_range(1..10);
            let random2 = rng.gen_range(1..10);

            runtime::spawn(async move {
                println!("Spawned Fn #{:02}: Start {}", i, time());
                Sleep::new(SECOND * random).await;
                runtime::spawn(async move {
                    Sleep::new(SECOND * random2).await;
                    println!("Spawned Fn #{:02}: Inner {}", i, time());
                });
                println!("Spawned Fn #{:02}: Ended {}", i, time());
            });
        }
        runtime::block_on(async {
            Sleep::new(11000).await;
            println!("Blocking Function Polled To Completion");
        });
    });
    runtime::wait();
    println!("End of Asynchronous Execution");
}

```

---
layout: default
eyebrow: See whorl run
---

## Demo

<Asciinema src="demo.cast" />

---
layout: section
num: "02"
---

# Writing futures by hand
Learn about Poll::Pending, Poll::Ready and .await

---
layout: split
eyebrow: Writing futures by hand
---

## What even is a future?

::left::

```rust {all|1|2|3-4|7|8|9}
pub trait Future {
    type Output;
    fn poll(self: Pin<&mut Self>, cx: &mut Context<'_>)
        -> Poll<Self::Output>;
}

pub enum Poll<T> {
    Ready(T),
    Pending,
}
```

::right::
- A state machine that computes a value
- You poll that machine to move the computation along
- If the computation is stalled it yields execution
- Futures can be used inside of futures by composing them like functions

---
layout: split
eyebrow: Writing futures by hand
---

## Building our own `Sleep` type

::left::

```rust {all|1-6|8-11|13-20|22-31|23|24|25-26|27-29}
use std::{
    future::Future,
    pin::Pin,
    task::{Context, Poll},
    time::SystemTime,
};

pub struct Sleep {
    now: SystemTime,
    ms: u128,
}

impl Sleep {
    pub fn new(ms: u128) -> Self {
        Self {
            now: SystemTime::now(),
            ms,
        }
    }
}

impl Future for Sleep {
    type Output = ();
    fn poll(self: Pin<&mut Self>, _: &mut Context) -> Poll<Self::Output> {
        if self.now.elapsed().unwrap().as_millis() >= self.ms {
            Poll::Ready(())
        } else {
            Poll::Pending
        }
    }
}
```

::right::

- `Sleep` allows us to pause computation until a certain amount of time has passed
- If enough time passes we signal to the executor driving this computation that it is ready
- If not then we are still waiting for this to complete
- It is important to note that if a `Future` returns `Poll::Pending` something must wake it to be polled again. In our case the executor will handle this

---
layout: statement
eyebrow: Writing futures by hand
---

# Asynchronous functions are unnamable types that implement `Future`

---
layout: code
eyebrow: Writing futures by hand
---

```rust
async fn example() {
    Sleep::new(2000).await;
    println!("done");
}
```
---
layout: code
eyebrow: Writing futures by hand
---

```rust
fn example() -> impl Future<Output=()> {
    async {
        Sleep::new(2000).await;
        println!("done");
    }
}
```
---
layout: code
eyebrow: Writing futures by hand
---

```rust {all|1|2-12|3|4|5-10|6-9|7|8}
fn example() -> impl Future<Output=()> {
    async {
        let mut sleep = Sleep::new(2000);
        let mut ctx = context_from_future();
        loop {
            match Pin::new(&mut sleep).as_mut().poll(ctx) {
                Poll::Ready(()) => break,
                Poll::Pending => yield,
            }
        }
        println!("done");
    }
}
```

---
layout: split
eyebrow: Writing futures by hand
---
## When should I write a Future by hand?

- If you need more control over the `Future` and the state machine
- You need access to the executor's internals to work
- `async fn` should cover most of your use cases though
---
layout: section
num: "03"
---

# Pin, Context, and Waker
Understanding what they actually do

---
layout: split
eyebrow: Pin, Context, and Waker
---

## What is `Pin`?

::left::

```rust
pub struct Pin<Ptr> {
    pointer: Ptr,
}
```

::right::

- If a value is contained in `Pin`, specifically a *pointer to a value*, that value will not move in memory
- The important distinction here is that `Pin` does not make the `Future` unmovable, it notes to the *type system* that it cannot move
- `Pin` is a marker type that has a contract when constructing it which is that the value `Ptr` cannot be moved
- `Pin<Box<T>>` is common because `T` is on the heap and will not move and `Box` points to `T`. If `Box` moves in memory this is fine as the value it points to does not move.
- This lets us uphold the contract that every time we call `poll` that the `Future` has not moved

---
layout: split
eyebrow: Pin, Context, and Waker
---

## We cannot talk about `Pin` without talking about `Unpin`

::left::

```rust
#[lang = "unpin"]
pub auto trait Unpin {}
```

```rust
let mut sleep = Sleep::new(2000);
Pin::new(&mut sleep).as_mut().poll(ctx)
```

```rust
pub struct PhantomPinned;
```
::right::
- Most types implement `Unpin` by default unless some type `T` needs pinning guarantees
- An example of a type that *does* need to have those pinning guarantees are the state machine futures generated by `async fn` which contain references to its locals across `await` points
- `Unpin` exists as an ergonomic escape hatch since most futures do not need that guarantee
- `Unpin` unlike `Pin` is a trait not a type. If a type is `!Unpin` it depends on its memory address not moving and if it is `Unpin` it does not matter
- Remember async functions are actually types that implement `Future` and thus can be `!Unpin`

---
layout: split
eyebrow: Pin, Context, and Waker
---

## What's a Context?

::left::

```rust
#[lang = "Context"]
pub struct Context<'a> {
    waker: &'a Waker,
    // Omitted due to it not being important for our purposes
}
```

::right::

- Currently `Context` is just a way to access a `Waker`
- Every call to `poll` has access to it
- Can be used to extend the functionality of types implementing `Future` without breaking the API
- An example considered, but not implemented or approved by the Rust project would be providing access to the I/O reactor through `Context` instead of a thread-local

---
layout: split
eyebrow: Pin, Context, and Waker
---

## What's Waker?

::left::

```rust
pub struct Waker {
    waker: RawWaker,
}

impl Waker {
    pub fn wake(self) {
        // The actual wakeup call is delegated through a virtual function call
        // to the implementation which is defined by the executor.

        // Don't call `drop` -- the waker will be consumed by `wake`.
        let this = ManuallyDrop::new(self);

        // SAFETY: This is safe because `Waker::from_raw` is the only way
        // to initialize `wake` and `data` requiring the user to acknowledge
        // that the contract of `RawWaker` is upheld.
        unsafe { (this.waker.vtable.wake)(this.waker.data) };
    }
    // Omitted for brevity
}
```

::right::

- This is a type that knows how to wake the future on the executor
- An executor defines how to handle waking a future by creating a `RawWaker` which contains a pointer to data and a vtable of functions to wake the futures
- These functions when called will put the future back onto the executor to be processed
- You only really need the `RawWaker` for complicated waking like dealing with epoll/kqueue or io_uring

---
layout: split
eyebrow: Pin, Context, and Waker
---

## The Wake trait

::left::

```rust
pub trait Wake {
    // Required method
    fn wake(self: Arc<Self>);

    // Provided method
    fn wake_by_ref(self: &Arc<Self>) { ... }
}
```

::right::

- This is an ergonomic alternative to making your own `RawWaker` and what we will use for `whorl`
- We can implement `Wake` for our `Task` type which will tell the executor how to put it back on to be polled again
- Most `Task` types in executors will be wrapped in an `Arc` anyways so you can avoid having to write a `RawWaker` yourself to construct a `Waker` type
- This will not work on embedded systems where you don't have access to `std::sync::Arc`, but you have the `RawWaker` for those cases

---
layout: section
num: "04"
---

# Building Whorl
Making our executor so it can run Futures

---
layout: split
eyebrow: Building Whorl
---

## Our std imports

::left::

```rust
pub mod runtime {
    use std::{
        collections::LinkedList,
        future::Future,
        pin::Pin,
        sync::{
            atomic::{AtomicUsize, Ordering},
            Arc,
            Mutex,
        },
        task::{
            Context,
            Poll,
            Wake,
            Waker,
        },
    };
```

::right::

- We want to put our tasks in a `LinkedList` so that we have a constant level of memory
- Most of our imports are what we covered so far
- Our sync imports are so we can work with multiple threads safely

---
layout: code
eyebrow: Building Whorl
---

## The Runtime

```rust {all|1-5|8-20|9|10|11|12|14-18|22-24|26-28}
    pub(crate) struct Runtime {
        queue: Queue,
        spawner: Spawner,
        tasks: AtomicUsize,
    }

    impl Runtime {
        fn start() {
            std::thread::spawn(|| loop {
                let task = match Runtime::get().queue.lock().unwrap().pop_front() {
                    Some(task) => task,
                    None => continue,
                };
                if task.will_block() {
                    while task.poll().is_pending() {}
                } else if task.poll().is_pending() {
                    task.wake();
                }
            });
        }

        pub(crate) fn get() -> &'static Runtime {
            &RUNTIME
        }

        pub(crate) fn spawner() -> Spawner {
            Runtime::get().spawner.clone()
        }
    }
```
---
layout: code
eyebrow: Building Whorl
---

## The Runtime (Cont.)

```rust {all|1|2|3|4-10}
    static RUNTIME: std::sync::LazyLock<Runtime> = std::sync::LazyLock::new(|| {
        Runtime::start();
        let queue = Arc::new(Mutex::new(LinkedList::new()));
        Runtime {
            spawner: Spawner {
                queue: queue.clone(),
            },
            queue,
            tasks: AtomicUsize::new(0),
        }
    });
```
---
layout: code
eyebrow: Building Whorl
---

## The Queue and Spawner

```rust {all|1|4-6|9-11|12-14|15-17|18-20}
    type Queue = Arc<Mutex<LinkedList<Arc<Task>>>>;

    #[derive(Clone)]
    pub(crate) struct Spawner {
        queue: Queue,
    }

    impl Spawner {
        fn spawn(self, future: impl Future<Output = ()> + Send + Sync + 'static) {
            self.inner_spawn(Task::new(false, future));
        }
        fn spawn_blocking(self, future: impl Future<Output = ()> + Send + Sync + 'static) {
            self.inner_spawn_blocking(Task::new(true, future));
        }
        fn inner_spawn(self, task: Arc<Task>) {
            self.queue.lock().unwrap().push_back(task);
        }
        fn inner_spawn_blocking(self, task: Arc<Task>) {
            self.queue.lock().unwrap().push_front(task);
        }
    }
```

---
layout: code
eyebrow: Building Whorl
---

## The public functions

```rust {all|1-3|4-6|7-10}
    pub fn spawn(future: impl Future<Output = ()> + Send + Sync + 'static) {
        Runtime::spawner().spawn(future);
    }
    pub fn block_on(future: impl Future<Output = ()> + Send + Sync + 'static) {
        Runtime::spawner().spawn_blocking(future);
    }
    pub fn wait() {
        let runtime = Runtime::get();
        while runtime.tasks.load(Ordering::Relaxed) > 0 {}
    }
```

---
layout: code
eyebrow: Building Whorl
---

## The Task type

```rust {all|1-4|2|7-13|8|9-12|15-17|19-23|25-27}
    struct Task {
        future: Mutex<Pin<Box<dyn Future<Output = ()> + Send + Sync + 'static>>>,
        block: bool,
    }

    impl Task {
        fn new(block: bool, future: impl Future<Output = ()> + Send + Sync + 'static) -> Arc<Self> {
            Runtime::get().tasks.fetch_add(1, Ordering::Relaxed);
            Arc::new(Task {
                future: Mutex::new(Box::pin(future)),
                block,
            })
        }

        fn waker(self: &Arc<Self>) -> Waker {
            self.clone().into()
        }

        fn poll(self: &Arc<Self>) -> Poll<()> {
            let waker = self.waker();
            let mut ctx = Context::from_waker(&waker);
            self.future.lock().unwrap().as_mut().poll(&mut ctx)
        }

        fn will_block(&self) -> bool {
            self.block
        }
    }
```

---
layout: code
eyebrow: Building Whorl
---

## The Task type (Cont.)

```rust {all|2-4|7-15|9-13}
    impl Drop for Task {
        fn drop(&mut self) {
            Runtime::get().tasks.fetch_sub(1, Ordering::Relaxed);
        }
    }

    impl Wake for Task {
        fn wake(self: Arc<Self>) {
            if self.will_block() {
                Runtime::spawner().inner_spawn_blocking(self);
            } else {
                Runtime::spawner().inner_spawn(self);
            }
        }
    }
}
```

---
layout: default
eyebrow: Building Whorl
---

## Conclusion

- That's it for building an executor that works!
- Only 131 lines of code are needed to build a bare bones executor
- There are no `async fn` just `fn` in this code
- It's just a bunch of sync functions in an async trenchcoat

---
layout: section
num: "05"
---

# Runtimes in the wild
Learning about different executors in the ecosystem and the problems that plague them

---
layout: default
eyebrow: Runtimes in the wild
---

# What executors are available now?

| Executor | Notes |
|---|---|
| tokio | The de facto standard for Rust. Fast and battle tested |
| smol | An alternative to tokio, but not really used in production systems |
| glommio | An executor from DataDog built around io_uring |
| monoio | An executor from ByteDance also built around io_uring |
| embassy | The executor to use if you are working with embedded systems |

- Really the only ones maintained these days are tokio and embassy
- If you're doing async code you're best off using tokio
- io_uring and completion based runtimes are still harder to maintain as Rust assumes it owns the data and isn't sharing it with the kernel and so it does not map as cleanly to our executor model
- Rust does not ship its own executor in std as what one person needs out of their async code might not be what someone else needs and so only the building blocks are shipped

---
layout: default
eyebrow: Runtimes in the wild
---
## Why no AsyncRead/AsyncWrite in std?

- Readiness Based vs Completion Based
    - `fn poll_read(self: Pin<&mut Self>, ctx: &mut Context, buf: &mut [u8])` works well for readiness based systems like epoll or kqueue as polling for completion is what these systems do
    - This does not work for completion based APIs like io_uring or Windows IOCP or I/O Ring where you hand off ownership of the buffer and get it back later
- There is no shared uninitialized buffer abstraction:
    - tokio has its `ReadBuf` type
    - The futures crate uses `&mut [u8]` (which means you have to zero initialize the buffer)
    - std lib has an unstable `BorrowedBuf` type
- `poll_*` vs `async fn`
    - `async fn read(&mut self, buf: &mut [u8])` would be great, but as of right now an async function is not dyn-compatible yet
    - There is also currently no stable way to require that a returned future is send
        - Proposed fix is Return Type Notation so something like `where R: AsyncRead<read(..): Send> + Send + 'static`
    - `poll_read/poll_write` avoid these problems, but now you're using a lower level api like `Future`
- Each runtime talks to the OS or embedded system differently to do I/O currently so they are not runtime agnostic

---
layout: default
eyebrow: Runtimes in the wild
---

## Why can't I mix and match Futures from one executor library on other executors?

- Tied to the implementation specific details like hidden global state
- Different traits for `AsyncRead`/`AsyncWrite`
- Things like spawning a new task or blocking on one are executor specific
- Some runtimes avoid this by spawning a background executor, but now you could be running more than one

---
layout: section
num: "06"
---

# Q&A
Time to answer your burning questions

---
layout: default
eyebrow: Conclusion
---

# Thanks for coming!

- Bluesky: mgattozzi.dev
- Twitter (or X): @mgattozzi
- Github: github.com/mgattozzi
- Email: michael@ductile.systems
