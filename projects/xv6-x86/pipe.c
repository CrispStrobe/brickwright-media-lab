/* SPDX-License-Identifier: MIT */
#include "types.h"
#include "user.h"

int
main(void)
{
  const uchar sent = 42;
  uchar received;
  int fd[2];
  int child;

  if(pipe(fd) < 0){
    printf(2, "pipe failed\n");
    exit();
  }
  child = fork();
  if(child < 0){
    printf(2, "fork failed\n");
    exit();
  }
  if(child == 0){
    close(fd[0]);
    if(write(fd[1], &sent, sizeof(sent)) != sizeof(sent))
      printf(2, "write failed\n");
    close(fd[1]);
    exit();
  }

  close(fd[1]);
  if(read(fd[0], &received, sizeof(received)) != sizeof(received)){
    printf(2, "read failed\n");
    exit();
  }
  close(fd[0]);
  if(wait() != child){
    printf(2, "wait failed\n");
    exit();
  }
  printf(1, "received %d\nchild reaped\n", (int)received);
  exit();
}
