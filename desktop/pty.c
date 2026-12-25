// Bridge a real macOS pseudoterminal to the desktop engine. stdin frames
// contain a 32-bit byte length, or zero followed by the terminal dimensions.
#include <arpa/inet.h>
#include <errno.h>
#include <poll.h>
#include <signal.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/ioctl.h>
#include <sys/wait.h>
#include <unistd.h>
#include <util.h>

static volatile sig_atomic_t stopping;
static void stop(int signal) { stopping = signal; }
static int transfer(int fd, void *data, size_t size, int writing) {
    char *ptr = data;
    while (size && !stopping) {
        ssize_t n = writing ? write(fd, ptr, size) : read(fd, ptr, size);
        if (n < 0 && errno == EINTR) continue;
        if (n <= 0) return -1;
        ptr += n; size -= n;
    }
    return stopping ? -1 : 0;
}
int main(int argc, char **argv) {
    if (argc < 4) return 2;
    struct winsize dims = {.ws_col = atoi(argv[1]), .ws_row = atoi(argv[2])};
    int master;
    pid_t child = forkpty(&master, NULL, NULL, &dims);
    if (child < 0) { perror("forkpty"); return 1; }
    if (!child) {
        execvp(argv[3], argv + 3);
        perror(argv[3]); _exit(127);
    }
    struct sigaction action = {.sa_handler = stop};
    sigaction(SIGTERM, &action, NULL);
    sigaction(SIGHUP, &action, NULL);
    signal(SIGPIPE, SIG_IGN);
    struct pollfd fds[] = {{master,POLLIN,0}, {STDIN_FILENO,POLLIN,0}};
    char bytes[65536];
    while (!stopping) {
        if (poll(fds,2,-1)<0) { if(errno==EINTR) continue; break; }
        if (fds[0].revents) {
            ssize_t n = read(master,bytes,sizeof bytes);
            if (n <= 0 || transfer(STDOUT_FILENO,bytes,n,1)) break;
        }
        if (fds[1].revents) {
            uint32_t length;
            if (transfer(0,&length,4,0)) break;
            length = ntohl(length);
            if (!length) {
                uint16_t size[2];
                if (transfer(0,size,4,0)) break;
                dims.ws_col=ntohs(size[0]); dims.ws_row=ntohs(size[1]);
                ioctl(master,TIOCSWINSZ,&dims);
            } else if (length > sizeof bytes || transfer(0,bytes,length,0) || transfer(master,bytes,length,1)) break;
        }
    }
    int status=0;
    pid_t fg=tcgetpgrp(master);
    close(master);
    if (waitpid(child,&status,WNOHANG)==0) {
        if (fg>0 && fg!=child) kill(-fg,SIGHUP);
        kill(-child,SIGHUP);
        for (int i=0; i<25; ++i) {
            if (waitpid(child,&status,WNOHANG)!=0) goto done;
            usleep(20000);
        }
        kill(-child,SIGKILL);
        waitpid(child,&status,0);
    }
done:
    return WIFEXITED(status) ? WEXITSTATUS(status) : 128+WTERMSIG(status);
}
