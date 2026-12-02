#include <errno.h>
#include <pthread.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/resource.h>
#include <unistd.h>
#include <spawn.h>
#include <sys/wait.h>

extern char **environ;

int proc_pid_rusage(int pid, int flavor, rusage_info_t *buffer);

static int sample(pid_t pid, struct rusage_info_v6 *info) {
  memset(info, 0, sizeof *info);
  return proc_pid_rusage(pid, RUSAGE_INFO_V6, (rusage_info_t *)info);
}

static volatile uint64_t sink;

static void work(uint64_t n) {
  for (uint64_t i = 0; i < n; i++) sink += i;
}

static void *thread_work(void *arg) {
  work((uint64_t)(uintptr_t)arg);
  return NULL;
}

int main(int argc, char **argv) {
  struct rusage_info_v6 a, b;
  if (argc > 1) {
    pid_t child;
    if (posix_spawnp(&child, argv[1], NULL, NULL, argv + 1, environ) != 0) return 2;
    siginfo_t status;
    waitid(P_PID, (id_t)child, &status, WEXITED | WNOWAIT);
    int rc = sample(child, &a);
    printf("child rc=%d instructions=%llu cycles=%llu\n", rc, a.ri_instructions, a.ri_cycles);
    waitpid(child, NULL, 0);
    return 0;
  }
  int rc = sample(getpid(), &a);
  printf("proc_pid_rusage rc=%d errno=%d instructions=%llu cycles=%llu user_ns=%llu\n", rc, rc ? errno : 0,
         a.ri_instructions, a.ri_cycles, a.ri_user_time);
  for (int round = 0; round < 6; round++) {
    sample(getpid(), &a);
    work(10000000);
    sample(getpid(), &b);
    printf("main-thread round=%d d_instructions=%llu d_cycles=%llu d_user_us=%llu\n", round,
           b.ri_instructions - a.ri_instructions, b.ri_cycles - a.ri_cycles, (b.ri_user_time - a.ri_user_time) / 1000);
  }
  for (int round = 0; round < 3; round++) {
    pthread_t t;
    sample(getpid(), &a);
    pthread_create(&t, NULL, thread_work, (void *)(uintptr_t)10000000);
    pthread_join(t, NULL);
    sample(getpid(), &b);
    printf("other-thread round=%d d_instructions=%llu d_cycles=%llu\n", round, b.ri_instructions - a.ri_instructions,
           b.ri_cycles - a.ri_cycles);
  }
  return 0;
}
