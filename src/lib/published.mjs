/** @template T extends {{id:string, data:{id?:string,locked:boolean}}}
 * @param {T[]} posts
 */
export function publishedPosts(posts) {
    const owners = new Map();
    return posts.filter((post) => {
        const { id, locked } = post.data;
        if (locked || !id) return false;
        if (owners.has(id)) {
            throw new Error(`Duplicate published blog ID ${id}: ${owners.get(id)} and ${post.id}`);
        }
        owners.set(id, post.id);
        return true;
    });
}
