int write();
int main() {
    char row[3];
    int n = 6 * 7;
    row[0] = n / 10 + '0';
    row[1] = n % 10 + '0';
    row[2] = '\n';
    write(1, row, 3);
    return 0;
}
